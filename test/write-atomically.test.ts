import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeAtomically } from "../src/binary.ts";

const tempDirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "engram-openbot-atomic-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function renameFails(): (from: string, to: string) => void {
  return () => {
    throw Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM" });
  };
}

const PEER = new TextEncoder().encode("peer binary");
const MINE = new TextEncoder().encode("my binary");

describe("writeAtomically", () => {
  test("accepts a peer-installed binary when the rename fails", () => {
    const dir = tempDir();
    const target = join(dir, "engram");
    writeFileSync(target, PEER);

    writeAtomically(target, MINE, renameFails());

    expect(readFileSync(target)).toEqual(Buffer.from(PEER));
    expect(readdirSync(dir)).toEqual(["engram"]);
  });

  test("rethrows when the rename fails and no peer installed the target", () => {
    const dir = tempDir();
    const target = join(dir, "engram");

    expect(() => writeAtomically(target, MINE, renameFails())).toThrow("EPERM");
    expect(readdirSync(dir)).toEqual([]);
  });

  test("rethrows when the target exists but is a directory", () => {
    const dir = tempDir();
    const target = join(dir, "engram");
    mkdirSync(target);

    expect(() => writeAtomically(target, MINE, renameFails())).toThrow("EPERM");
    expect(readdirSync(dir)).toEqual(["engram"]);
  });
});
