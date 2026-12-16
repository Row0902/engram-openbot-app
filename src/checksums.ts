export class ChecksumMismatchError extends Error {
  readonly code = "ENGRAM_CHECKSUM_MISMATCH";

  constructor(fileName: string, expected: string, actual: string) {
    super(
      `Checksum mismatch for ${fileName}: expected ${expected}, got ${actual}. ` +
        "Nothing was written; the download was discarded.",
    );
    this.name = "ChecksumMismatchError";
  }
}

export class MissingChecksumError extends Error {
  readonly code = "ENGRAM_CHECKSUM_MISSING";

  constructor(fileName: string) {
    super(`The release checksums.txt does not list ${fileName}.`);
    this.name = "MissingChecksumError";
  }
}

const LINE = /^([0-9a-fA-F]{64})\s+\*?(.+)$/u;

/** Returns the lowercase hex digest listed for `fileName`, or null when absent. */
export function expectedSha256(checksumsText: string, fileName: string): string | null {
  for (const rawLine of checksumsText.split(/\r?\n/u)) {
    const match = LINE.exec(rawLine.trim());
    if (match === null) continue;
    const digest = match[1];
    const name = match[2];
    if (digest === undefined || name === undefined) continue;
    if (name.trim() === fileName) return digest.toLowerCase();
  }
  return null;
}

export function verifySha256(bytes: Uint8Array, expected: string, fileName: string): void {
  const actual = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
  if (actual !== expected) throw new ChecksumMismatchError(fileName, expected, actual);
}
