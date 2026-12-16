import { describe, expect, test } from "bun:test";
import { ChecksumMismatchError, expectedSha256, verifySha256 } from "../src/checksums.ts";

const BINARY = new TextEncoder().encode("archive-bytes");
const DIGEST = new Bun.CryptoHasher("sha256").update(BINARY).digest("hex");
const NAME = "engram_3.7.2_linux_amd64.tar.gz";

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : undefined;
}

describe("checksums", () => {
  test("expectedSha256 parses hash and name", () => {
    const text = `${DIGEST}  ${NAME}\n${"0".repeat(64)}  other.tgz\n`;
    expect(expectedSha256(text, NAME)).toBe(DIGEST);
  });

  test("expectedSha256 returns null when the file is absent", () => {
    const text = `${DIGEST}  other.tgz\n`;
    expect(expectedSha256(text, NAME)).toBeNull();
  });

  test("verifySha256 accepts matching bytes", () => {
    expect(() => verifySha256(BINARY, DIGEST, NAME)).not.toThrow();
  });

  test("verifySha256 throws ChecksumMismatchError on tampered bytes", () => {
    const tampered = new TextEncoder().encode("tampered-bytes");
    let caught: unknown;
    try {
      verifySha256(tampered, DIGEST, NAME);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ChecksumMismatchError);
    expect(errorCode(caught)).toBe("ENGRAM_CHECKSUM_MISMATCH");
  });
});
