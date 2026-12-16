import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dir, "..");
const MAX_LINES = 200;

function walkTs(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTs(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      results.push(full);
    }
  }
  return results;
}

function rootMarkdown(): string[] {
  return readdirSync(ROOT, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => join(ROOT, entry.name));
}

function walkMarkdown(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkMarkdown(full));
    else if (entry.isFile() && entry.name.endsWith(".md")) results.push(full);
  }
  return results;
}

function lineCount(file: string): number {
  const text = readFileSync(file, "utf8");
  if (text.length === 0) return 0;
  const lines = text.split("\n");
  return text.endsWith("\n") ? lines.length - 1 : lines.length;
}

describe("file line limits", () => {
  const files = [
    ...walkTs(join(ROOT, "src")),
    ...walkTs(join(ROOT, "test")),
    ...rootMarkdown(),
    ...walkMarkdown(join(ROOT, "docs")),
  ];

  test("the walk found source, test and markdown files", () => {
    expect(files.length).toBeGreaterThan(0);
    expect(files.some((file) => file.endsWith(".md"))).toBe(true);
    expect(files.some((file) => file.includes(`${join(ROOT, "docs")}`))).toBe(true);
    expect(files.some((file) => file.includes(`${join(ROOT, "src")}`))).toBe(true);
  });

  test("every file is at most 200 lines", () => {
    const over = files
      .map((file) => ({ file: relative(ROOT, file), lines: lineCount(file) }))
      .filter((entry) => entry.lines > MAX_LINES);
    expect(
      over.map((entry) => `${entry.file} has ${entry.lines} lines (limit ${MAX_LINES})`),
    ).toEqual([]);
  });
});
