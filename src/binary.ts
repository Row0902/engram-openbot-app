import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { DEFAULT_VERSION, fetchVerifiedBinary, type FetchLike } from "./download.ts";
import { assetFor } from "./platform.ts";

export interface ResolveOptions {
  readonly platform: string;
  readonly arch: string;
  readonly version: string;
  readonly env: Record<string, string | undefined>;
  readonly homeDir: string;
  readonly fetchImpl: FetchLike;
}

function defaultFetch(url: string): Promise<Response> {
  return fetch(url);
}

function findOnPath(binaryName: string, env: Record<string, string | undefined>): string | null {
  const pathValue = env["PATH"];
  if (pathValue === undefined || pathValue.length === 0) return null;
  for (const dir of pathValue.split(delimiter)) {
    if (dir.length === 0) continue;
    const candidate = join(dir, binaryName);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

type Rename = (from: string, to: string) => void;

function isInstalledFile(target: string): boolean {
  try {
    return statSync(target).isFile();
  } catch {
    return false;
  }
}

/**
 * Writes `bytes` to `target` through a sibling temp file. When the final rename
 * fails because a peer launcher already installed the same verified binary
 * (Windows refuses to rename onto a running image), the peer's file is accepted
 * and the temp file is discarded.
 */
export function writeAtomically(target: string, bytes: Uint8Array, rename: Rename = renameSync): void {
  mkdirSync(join(target, ".."), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  try {
    writeFileSync(temp, bytes, { mode: 0o755 });
    chmodSync(temp, 0o755);
  } catch (cause) {
    rmSync(temp, { force: true });
    throw cause;
  }
  try {
    rename(temp, target);
  } catch (cause) {
    rmSync(temp, { force: true });
    if (isInstalledFile(target)) return;
    throw cause;
  }
}

async function downloadTo(cacheRoot: string, version: string, options: ResolveOptions): Promise<string> {
  const asset = assetFor(options.platform, options.arch, version);
  const binary = await fetchVerifiedBinary(asset, version, options.fetchImpl);
  const target = join(cacheRoot, version, asset.binaryName);
  writeAtomically(target, binary);
  return target;
}

/**
 * Resolves the Engram binary: ENGRAM_BIN, then `engram` on PATH, then a cached
 * pinned release, and finally a verified download of that pinned release.
 */
export async function resolveEngramBinary(overrides: Partial<ResolveOptions> = {}): Promise<string> {
  const env = overrides.env ?? process.env;
  const options: ResolveOptions = {
    platform: overrides.platform ?? process.platform,
    arch: overrides.arch ?? process.arch,
    version: overrides.version ?? env["ENGRAM_VERSION"] ?? DEFAULT_VERSION,
    env,
    homeDir: overrides.homeDir ?? homedir(),
    fetchImpl: overrides.fetchImpl ?? defaultFetch,
  };
  const explicit = options.env["ENGRAM_BIN"];
  if (explicit !== undefined && explicit.length > 0) return explicit;

  const asset = assetFor(options.platform, options.arch, options.version);
  const onPath = findOnPath(asset.binaryName, options.env);
  if (onPath !== null) return onPath;

  const cacheRoot = options.env["ENGRAM_CACHE_DIR"] ?? join(options.homeDir, ".engram", "bin");
  const cached = join(cacheRoot, options.version, asset.binaryName);
  if (existsSync(cached)) return cached;

  return downloadTo(cacheRoot, options.version, options);
}
