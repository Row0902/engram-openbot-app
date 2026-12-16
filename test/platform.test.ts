import { describe, expect, test } from "bun:test";
import { assetFor, UnsupportedPlatformError } from "../src/platform.ts";

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : undefined;
}

describe("assetFor", () => {
  test("linux x64 maps to a tar.gz", () => {
    expect(assetFor("linux", "x64", "3.7.2")).toEqual({
      fileName: "engram_3.7.2_linux_amd64.tar.gz",
      archive: "tar.gz",
      binaryName: "engram",
    });
  });

  test("darwin arm64 maps to a tar.gz", () => {
    expect(assetFor("darwin", "arm64", "3.7.2")).toEqual({
      fileName: "engram_3.7.2_darwin_arm64.tar.gz",
      archive: "tar.gz",
      binaryName: "engram",
    });
  });

  test("win32 x64 maps to a zip with engram.exe", () => {
    expect(assetFor("win32", "x64", "3.7.2")).toEqual({
      fileName: "engram_3.7.2_windows_amd64.zip",
      archive: "zip",
      binaryName: "engram.exe",
    });
  });

  test("unsupported platform throws a typed error", () => {
    let caught: unknown;
    try {
      assetFor("linux", "ia32", "3.7.2");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(UnsupportedPlatformError);
    expect(errorCode(caught)).toBe("ENGRAM_UNSUPPORTED_PLATFORM");
  });
});
