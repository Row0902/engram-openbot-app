import { afterEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveEngramBinary, type ResolveOptions } from "../src/binary.ts";
import { releaseUrl, type FetchLike, type FetchResponse } from "../src/download.ts";
import { buildTarGz } from "./fixtures.ts";

const VERSION = "3.7.2";
const BINARY_BYTES = new TextEncoder().encode("#!/bin/sh\necho engram\n");
const tempDirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "engram-openbot-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function textResponse(text: string): FetchResponse {
  return {
    ok: true,
    status: 200,
    text: async () => text,
    arrayBuffer: async () => new ArrayBuffer(0),
  };
}

function bytesResponse(bytes: Uint8Array): FetchResponse {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return {
    ok: true,
    status: 200,
    text: async () => "",
    arrayBuffer: async () => buffer,
  };
}

function sha256Hex(bytes: Uint8Array): string {
  return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : undefined;
}

function options(
  env: Record<string, string | undefined>,
  homeDir: string,
  fetchImpl: FetchLike,
): ResolveOptions {
  return { platform: "linux", arch: "x64", version: VERSION, env, homeDir, fetchImpl };
}

describe("resolveEngramBinary", () => {
  test("ENGRAM_BIN wins and no fetch happens", async () => {
    let fetches = 0;
    const fetchImpl: FetchLike = async () => {
      fetches += 1;
      throw new Error("network must not be used");
    };
    const resolved = await resolveEngramBinary(
      options({ ENGRAM_BIN: "/custom/engram" }, tempDir(), fetchImpl),
    );
    expect(resolved).toBe("/custom/engram");
    expect(fetches).toBe(0);
  });

  test("finds a fake engram executable on PATH", async () => {
    const binDir = tempDir();
    const binaryPath = join(binDir, "engram");
    writeFileSync(binaryPath, "#!/bin/sh\n", { mode: 0o755 });
    let fetches = 0;
    const fetchImpl: FetchLike = async () => {
      fetches += 1;
      throw new Error("network must not be used");
    };
    const resolved = await resolveEngramBinary(options({ PATH: binDir }, tempDir(), fetchImpl));
    expect(resolved).toBe(binaryPath);
    expect(fetches).toBe(0);
  });

  test("pre-existing cache file is returned without fetch", async () => {
    const cache = tempDir();
    const versionDir = join(cache, VERSION);
    mkdirSync(versionDir, { recursive: true });
    const cached = join(versionDir, "engram");
    writeFileSync(cached, BINARY_BYTES);
    let fetches = 0;
    const fetchImpl: FetchLike = async () => {
      fetches += 1;
      throw new Error("network must not be used");
    };
    const resolved = await resolveEngramBinary(
      options({ ENGRAM_CACHE_DIR: cache }, tempDir(), fetchImpl),
    );
    expect(resolved).toBe(cached);
    expect(fetches).toBe(0);
  });

  test("cold cache downloads, verifies, caches and reuses", async () => {
    const archive = buildTarGz([
      { name: "tools/x", data: "helper" },
      { name: "engram", data: BINARY_BYTES },
    ]);
    const assetName = `engram_${VERSION}_linux_amd64.tar.gz`;
    const checksums = `${sha256Hex(archive)}  ${assetName}\n`;
    const checksumsUrl = releaseUrl(VERSION, "checksums.txt");
    const archiveUrl = releaseUrl(VERSION, assetName);
    let fetches = 0;
    const fetchImpl: FetchLike = async (url) => {
      fetches += 1;
      if (url === checksumsUrl) return textResponse(checksums);
      if (url === archiveUrl) return bytesResponse(archive);
      throw new Error(`unexpected url ${url}`);
    };
    const cache = tempDir();
    const resolveOptions = options({ ENGRAM_CACHE_DIR: cache }, tempDir(), fetchImpl);

    const resolved = await resolveEngramBinary(resolveOptions);
    const expectedPath = join(cache, VERSION, "engram");
    expect(resolved).toBe(expectedPath);
    expect(fetches).toBe(2);
    expect(existsSync(expectedPath)).toBe(true);
    expect(Array.from(readFileSync(expectedPath))).toEqual(Array.from(BINARY_BYTES));
    const mode = statSync(expectedPath).mode;
    expect(process.platform === "win32" || (mode & 0o100) !== 0).toBe(true);

    const again = await resolveEngramBinary(resolveOptions);
    expect(again).toBe(expectedPath);
    expect(fetches).toBe(2);
  });

  test("checksum mismatch rejects and leaves the cache unchanged", async () => {
    const archive = buildTarGz([{ name: "engram", data: BINARY_BYTES }]);
    const tampered = buildTarGz([{ name: "engram", data: "tampered" }]);
    const assetName = `engram_${VERSION}_linux_amd64.tar.gz`;
    const checksums = `${sha256Hex(archive)}  ${assetName}\n`;
    const checksumsUrl = releaseUrl(VERSION, "checksums.txt");
    const archiveUrl = releaseUrl(VERSION, assetName);
    const fetchImpl: FetchLike = async (url) => {
      if (url === checksumsUrl) return textResponse(checksums);
      if (url === archiveUrl) return bytesResponse(tampered);
      throw new Error(`unexpected url ${url}`);
    };
    const cache = tempDir();
    const before = readdirSync(cache);
    let caught: unknown;
    try {
      await resolveEngramBinary(options({ ENGRAM_CACHE_DIR: cache }, tempDir(), fetchImpl));
    } catch (error) {
      caught = error;
    }
    expect(errorCode(caught)).toBe("ENGRAM_CHECKSUM_MISMATCH");
    expect(readdirSync(cache)).toEqual(before);
  });
});
