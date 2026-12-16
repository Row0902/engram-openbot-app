import { extractBinary } from "./archive.ts";
import { expectedSha256, MissingChecksumError, verifySha256 } from "./checksums.ts";
import type { ReleaseAsset } from "./platform.ts";

export const DEFAULT_VERSION = "3.7.2";
export const RELEASES_BASE = "https://github.com/Gentleman-Programming/engram/releases/download";

export interface FetchResponse {
  readonly ok: boolean;
  readonly status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}

export type FetchLike = (url: string) => Promise<FetchResponse>;

export class ReleaseDownloadError extends Error {
  readonly code = "ENGRAM_DOWNLOAD_FAILED";

  constructor(url: string, detail: string) {
    super(`Could not download ${url}: ${detail}`);
    this.name = "ReleaseDownloadError";
  }
}

export function releaseUrl(version: string, fileName: string): string {
  return `${RELEASES_BASE}/v${version}/${fileName}`;
}

async function fetchOk(url: string, fetchImpl: FetchLike): Promise<FetchResponse> {
  let response: FetchResponse;
  try {
    response = await fetchImpl(url);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new ReleaseDownloadError(url, detail);
  }
  if (!response.ok) throw new ReleaseDownloadError(url, `HTTP ${response.status}`);
  return response;
}

/** Downloads the pinned release asset, verifies it against checksums.txt, and returns the binary bytes. */
export async function fetchVerifiedBinary(
  asset: ReleaseAsset,
  version: string,
  fetchImpl: FetchLike,
): Promise<Uint8Array> {
  const checksumsResponse = await fetchOk(releaseUrl(version, "checksums.txt"), fetchImpl);
  const checksums = await checksumsResponse.text();
  const expected = expectedSha256(checksums, asset.fileName);
  if (expected === null) throw new MissingChecksumError(asset.fileName);

  const archiveResponse = await fetchOk(releaseUrl(version, asset.fileName), fetchImpl);
  const archive = new Uint8Array(await archiveResponse.arrayBuffer());
  verifySha256(archive, expected, asset.fileName);
  return extractBinary(archive, asset.archive, asset.binaryName);
}
