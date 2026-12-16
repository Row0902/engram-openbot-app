export type ArchiveKind = "tar.gz" | "zip";

export interface ReleaseAsset {
  readonly fileName: string;
  readonly archive: ArchiveKind;
  readonly binaryName: string;
}

export class UnsupportedPlatformError extends Error {
  readonly code = "ENGRAM_UNSUPPORTED_PLATFORM";

  constructor(platform: string, arch: string) {
    super(
      `Engram has no prebuilt binary for ${platform}/${arch}. ` +
        "Install Engram yourself and set ENGRAM_BIN to its path.",
    );
    this.name = "UnsupportedPlatformError";
  }
}

interface Target {
  readonly os: string;
  readonly archive: ArchiveKind;
  readonly binaryName: string;
}

const TARGETS: ReadonlyMap<string, Target> = new Map([
  ["linux:x64", { os: "linux", archive: "tar.gz", binaryName: "engram" }],
  ["linux:arm64", { os: "linux", archive: "tar.gz", binaryName: "engram" }],
  ["darwin:x64", { os: "darwin", archive: "tar.gz", binaryName: "engram" }],
  ["darwin:arm64", { os: "darwin", archive: "tar.gz", binaryName: "engram" }],
  ["win32:x64", { os: "windows", archive: "zip", binaryName: "engram.exe" }],
  ["win32:arm64", { os: "windows", archive: "zip", binaryName: "engram.exe" }],
]);

const ARCH_NAMES: ReadonlyMap<string, string> = new Map([
  ["x64", "amd64"],
  ["arm64", "arm64"],
]);

export function assetFor(platform: string, arch: string, version: string): ReleaseAsset {
  const key = `${platform}:${arch}`;
  const target = TARGETS.get(key);
  const archName = ARCH_NAMES.get(arch);
  if (!target || !archName) throw new UnsupportedPlatformError(platform, arch);
  return {
    fileName: `engram_${version}_${target.os}_${archName}.${target.archive}`,
    archive: target.archive,
    binaryName: target.binaryName,
  };
}
