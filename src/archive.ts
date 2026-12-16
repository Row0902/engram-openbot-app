import { gunzipSync, inflateRawSync } from "node:zlib";

export class ArchiveFormatError extends Error {
  readonly code = "ENGRAM_ARCHIVE_FORMAT";

  constructor(detail: string) {
    super(`The downloaded archive could not be read: ${detail}`);
    this.name = "ArchiveFormatError";
  }
}

function baseName(entryPath: string): string {
  const parts = entryPath.split("/");
  return parts[parts.length - 1] ?? "";
}

/** Extracts `wanted` from a tar.gz buffer; returns null when no entry matches. */
export function extractFromTarGz(archive: Uint8Array, wanted: string): Uint8Array | null {
  let tar: Buffer;
  try {
    tar = gunzipSync(archive);
  } catch (cause) {
    throw new ArchiveFormatError("gzip stream is invalid");
  }
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) return null;
    const name = readCString(header, 0, 100);
    const prefix = readCString(header, 345, 155);
    const fullName = prefix.length > 0 ? `${prefix}/${name}` : name;
    const sizeText = readCString(header, 124, 12).trim();
    const size = sizeText.length > 0 ? Number.parseInt(sizeText, 8) : 0;
    if (!Number.isFinite(size) || size < 0) throw new ArchiveFormatError(`bad entry size for ${fullName}`);
    const typeFlag = header[156];
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if ((typeFlag === 0 || typeFlag === 48) && baseName(fullName) === wanted) {
      if (dataEnd > tar.length) throw new ArchiveFormatError(`entry ${fullName} is truncated`);
      return new Uint8Array(tar.subarray(dataStart, dataEnd));
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  return null;
}

function readCString(buffer: Buffer, start: number, maxLength: number): string {
  const slice = buffer.subarray(start, start + maxLength);
  const end = slice.indexOf(0);
  return slice.subarray(0, end === -1 ? slice.length : end).toString("utf8");
}

interface ZipEntry {
  readonly name: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly localHeaderOffset: number;
}

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

/** Extracts `wanted` from a zip buffer; returns null when no entry matches. */
export function extractFromZip(archive: Uint8Array, wanted: string): Uint8Array | null {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const eocd = findEndOfCentralDirectory(view);
  if (eocd === -1) throw new ArchiveFormatError("zip end-of-central-directory record not found");
  const entryCount = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  for (let i = 0; i < entryCount; i += 1) {
    if (cursor + 46 > archive.byteLength) throw new ArchiveFormatError("zip central directory is truncated");
    if (view.getUint32(cursor, true) !== CENTRAL_SIGNATURE) throw new ArchiveFormatError("bad central entry");
    const entry = readCentralEntry(archive, view, cursor);
    cursor += 46 + view.getUint16(cursor + 28, true) + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
    if (baseName(entry.name) !== wanted) continue;
    return readZipEntryData(archive, view, entry);
  }
  return null;
}

function findEndOfCentralDirectory(view: DataView): number {
  const minimum = Math.max(0, view.byteLength - 65_557);
  for (let offset = view.byteLength - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === EOCD_SIGNATURE) return offset;
  }
  return -1;
}

function readCentralEntry(archive: Uint8Array, view: DataView, cursor: number): ZipEntry {
  const nameLength = view.getUint16(cursor + 28, true);
  const nameBytes = archive.subarray(cursor + 46, cursor + 46 + nameLength);
  return {
    name: new TextDecoder().decode(nameBytes),
    method: view.getUint16(cursor + 10, true),
    compressedSize: view.getUint32(cursor + 20, true),
    localHeaderOffset: view.getUint32(cursor + 42, true),
  };
}

function readZipEntryData(archive: Uint8Array, view: DataView, entry: ZipEntry): Uint8Array {
  const local = entry.localHeaderOffset;
  if (view.getUint32(local, true) !== LOCAL_SIGNATURE) throw new ArchiveFormatError("bad local header");
  const nameLength = view.getUint16(local + 26, true);
  const extraLength = view.getUint16(local + 28, true);
  const start = local + 30 + nameLength + extraLength;
  const compressed = archive.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return new Uint8Array(compressed);
  if (entry.method === 8) return new Uint8Array(inflateRawSync(compressed));
  throw new ArchiveFormatError(`unsupported zip compression method ${entry.method}`);
}

export function extractBinary(archive: Uint8Array, kind: "tar.gz" | "zip", wanted: string): Uint8Array {
  const binary = kind === "zip" ? extractFromZip(archive, wanted) : extractFromTarGz(archive, wanted);
  if (binary === null) throw new ArchiveFormatError(`no entry named ${wanted} in the ${kind} archive`);
  return binary;
}
