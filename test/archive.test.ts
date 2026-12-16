import { describe, expect, test } from "bun:test";
import { ArchiveFormatError, extractBinary } from "../src/archive.ts";
import { buildStoredZip, buildTarGz, type FixtureEntry } from "./fixtures.ts";

const BINARY = new TextEncoder().encode("#!/bin/sh\necho engram-fixture\n");
const OTHER = new TextEncoder().encode("not the binary");

function entries(): FixtureEntry[] {
  return [
    { name: "tools/x", data: OTHER },
    { name: "engram", data: BINARY },
  ];
}

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : undefined;
}

describe("archive extraction", () => {
  test("extracts engram from an in-memory tar.gz", () => {
    const archive = buildTarGz(entries());
    const extracted = extractBinary(archive, "tar.gz", "engram");
    expect(Array.from(extracted)).toEqual(Array.from(BINARY));
  });

  test("extracts engram from an in-memory stored zip", () => {
    const archive = buildStoredZip(entries());
    const extracted = extractBinary(archive, "zip", "engram");
    expect(Array.from(extracted)).toEqual(Array.from(BINARY));
  });

  test("missing tar.gz entry throws ArchiveFormatError", () => {
    const archive = buildTarGz(entries());
    let caught: unknown;
    try {
      extractBinary(archive, "tar.gz", "missing");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ArchiveFormatError);
    expect(errorCode(caught)).toBe("ENGRAM_ARCHIVE_FORMAT");
  });

  test("missing zip entry throws ArchiveFormatError", () => {
    const archive = buildStoredZip(entries());
    let caught: unknown;
    try {
      extractBinary(archive, "zip", "missing");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ArchiveFormatError);
    expect(errorCode(caught)).toBe("ENGRAM_ARCHIVE_FORMAT");
  });
});
