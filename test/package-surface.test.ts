import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

describe("package surface", () => {
  const pkg = readJson(join(ROOT, "package.json"));

  test("package.json is a module with no runtime dependencies", () => {
    expect(isRecord(pkg)).toBe(true);
    if (!isRecord(pkg)) return;
    expect(pkg["type"]).toBe("module");
    const dependencies = pkg["dependencies"];
    if (dependencies !== undefined) {
      expect(isRecord(dependencies)).toBe(true);
      if (isRecord(dependencies)) expect(Object.keys(dependencies)).toEqual([]);
    }
  });

  test("every files entry exists on disk", () => {
    expect(isRecord(pkg)).toBe(true);
    if (!isRecord(pkg)) return;
    const files = pkg["files"];
    expect(Array.isArray(files)).toBe(true);
    if (!Array.isArray(files)) return;
    expect(files.length).toBeGreaterThan(0);
    for (const entry of files) {
      expect(typeof entry).toBe("string");
      if (typeof entry === "string") expect(existsSync(join(ROOT, entry))).toBe(true);
    }
  });

  test("bin entry exists and starts with the bun shebang", () => {
    expect(isRecord(pkg)).toBe(true);
    if (!isRecord(pkg)) return;
    const bin = pkg["bin"];
    expect(isRecord(bin)).toBe(true);
    if (!isRecord(bin)) return;
    const cli = bin["engram-openbot"];
    expect(typeof cli).toBe("string");
    if (typeof cli !== "string") return;
    const cliPath = join(ROOT, cli);
    expect(existsSync(cliPath)).toBe(true);
    expect(readFileSync(cliPath, "utf8").startsWith("#!/usr/bin/env bun")).toBe(true);
  });
});
