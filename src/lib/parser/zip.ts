/**
 * Safe ZIP extraction for Instagram archives.
 *
 * - Streams the archive through fflate so that *actual* decompressed bytes
 *   are counted (declared sizes in a ZIP header can lie → ZIP bomb guard).
 * - Only `.json` entries are inflated; media is skipped without decompression.
 * - Rejects path traversal / absolute paths (we never write to disk, but the
 *   names are still normalised and validated).
 */
import { Unzip, UnzipInflate, unzipSync } from "fflate";

export const LIMITS = {
  maxArchiveBytes: 4 * 1024 ** 3, // 4 GB compressed input
  maxJsonFileBytes: 256 * 1024 ** 2, // 256 MB per JSON file
  maxTotalJsonBytes: 1.5 * 1024 ** 3, // 1.5 GB decompressed JSON in total
  maxEntries: 200_000,
  maxRatio: 400, // decompressed / compressed per entry, once above 32 MB
};

export class ArchiveError extends Error {
  constructor(
    public code:
      | "NOT_ZIP"
      | "CORRUPT"
      | "TOO_LARGE"
      | "ZIP_BOMB"
      | "HTML_EXPORT"
      | "NO_JSON"
      | "UNRECOGNIZED"
      | "CANCELLED",
    message: string,
  ) {
    super(message);
    this.name = "ArchiveError";
  }
}

export interface ExtractedEntry {
  path: string;
  bytes: Uint8Array;
}

export interface ZipScan {
  json: ExtractedEntry[];
  htmlCount: number;
  mediaCount: number;
  entryCount: number;
  skippedUnsafe: string[];
}

export function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05) && (bytes[3] === 0x04 || bytes[3] === 0x06);
}

/** A complete ZIP ends with an End Of Central Directory record (PK) within the last 64 KB + 22 bytes. */
export function hasEndOfCentralDirectory(bytes: Uint8Array): boolean {
  const stop = Math.max(0, bytes.length - 65_557);
  for (let i = bytes.length - 22; i >= stop; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) return true;
  }
  return false;
}

/** Normalise an entry name; returns null for unsafe names. */
export function safePath(name: string): string | null {
  const p = name.replace(/\\/g, "/");
  if (p.startsWith("/") || /^[a-zA-Z]:/.test(p) || p.includes("\0")) return null;
  const parts = p.split("/");
  if (parts.some((s) => s === "..")) return null;
  return parts.filter((s) => s && s !== ".").join("/");
}

const isJsonName = (p: string) => p.toLowerCase().endsWith(".json") && !p.split("/").some((s) => s.startsWith("__MACOSX") || s.startsWith("._"));

export function scanZip(
  bytes: Uint8Array,
  onProgress?: (fraction: number, files: number) => void,
  isCancelled?: () => boolean,
): ZipScan {
  if (bytes.length > LIMITS.maxArchiveBytes) throw new ArchiveError("TOO_LARGE", "This archive is larger than 4 GB. Request a smaller date range or lower media quality.");
  if (!isZip(bytes)) throw new ArchiveError("NOT_ZIP", "That file is not a ZIP archive.");
  if (!hasEndOfCentralDirectory(bytes)) throw new ArchiveError("CORRUPT", "This ZIP file is incomplete — the download may have been interrupted. Try downloading it again.");
  try {
    return streamScan(bytes, onProgress, isCancelled);
  } catch (err) {
    if (err instanceof ArchiveError && err.code !== "CORRUPT") throw err;
    // Some archives (stored entries with data descriptors) can't be streamed: fall back to the central directory.
    return directoryScan(bytes);
  }
}

function streamScan(bytes: Uint8Array, onProgress?: (f: number, n: number) => void, isCancelled?: () => boolean): ZipScan {
  const result: ZipScan = { json: [], htmlCount: 0, mediaCount: 0, entryCount: 0, skippedUnsafe: [] };
  let total = 0;
  let failure: ArchiveError | null = null;

  const unzip = new Unzip((file) => {
    result.entryCount++;
    if (result.entryCount > LIMITS.maxEntries) {
      failure ??= new ArchiveError("ZIP_BOMB", "This archive contains an unreasonable number of files.");
      return;
    }
    const path = safePath(file.name);
    if (path === null) {
      result.skippedUnsafe.push(file.name);
      return;
    }
    const lower = path.toLowerCase();
    if (lower.endsWith(".html") || lower.endsWith(".htm")) result.htmlCount++;
    if (/\.(jpe?g|png|webp|heic|mp4|mov|m4a|aac|gif|srt)$/.test(lower)) result.mediaCount++;
    if (!isJsonName(path) || lower.endsWith("/")) return;
    if (file.originalSize !== undefined && file.originalSize > LIMITS.maxJsonFileBytes) {
      failure ??= new ArchiveError("TOO_LARGE", `${path} is larger than the supported size for a single file.`);
      return;
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    file.ondata = (err, data, final) => {
      if (err) {
        failure ??= new ArchiveError("CORRUPT", "Part of this archive could not be decompressed. It may be damaged or incomplete.");
        return;
      }
      size += data.length;
      total += data.length;
      if (size > LIMITS.maxJsonFileBytes || total > LIMITS.maxTotalJsonBytes) {
        failure ??= new ArchiveError("ZIP_BOMB", "This archive expands to far more data than an Instagram export should.");
        file.terminate();
        return;
      }
      if (file.size && size > 32 * 1024 ** 2 && size / file.size > LIMITS.maxRatio) {
        failure ??= new ArchiveError("ZIP_BOMB", "This archive has a suspicious compression ratio and was not processed.");
        file.terminate();
        return;
      }
      chunks.push(data);
      if (final) result.json.push({ path, bytes: concat(chunks, size) });
    };
    file.start();
  });
  unzip.register(UnzipInflate);

  const CHUNK = 1024 * 1024;
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    if (isCancelled?.()) throw new ArchiveError("CANCELLED", "Cancelled.");
    const end = Math.min(offset + CHUNK, bytes.length);
    unzip.push(bytes.subarray(offset, end), end >= bytes.length);
    if (failure) throw failure;
    onProgress?.(end / bytes.length, result.json.length);
  }
  if (failure) throw failure;
  if (result.entryCount === 0) throw new ArchiveError("CORRUPT", "No files could be read from this archive.");
  return result;
}

function directoryScan(bytes: Uint8Array): ZipScan {
  const result: ZipScan = { json: [], htmlCount: 0, mediaCount: 0, entryCount: 0, skippedUnsafe: [] };
  let total = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        result.entryCount++;
        const path = safePath(f.name);
        if (!path) {
          result.skippedUnsafe.push(f.name);
          return false;
        }
        const lower = path.toLowerCase();
        if (lower.endsWith(".html")) result.htmlCount++;
        if (!isJsonName(path)) return false;
        if (f.originalSize > LIMITS.maxJsonFileBytes) throw new ArchiveError("TOO_LARGE", `${path} is too large.`);
        if (f.size > 0 && f.originalSize > 32 * 1024 ** 2 && f.originalSize / f.size > LIMITS.maxRatio) throw new ArchiveError("ZIP_BOMB", "Suspicious compression ratio.");
        total += f.originalSize;
        if (total > LIMITS.maxTotalJsonBytes) throw new ArchiveError("ZIP_BOMB", "This archive expands to far more data than an Instagram export should.");
        return true;
      },
    });
  } catch (err) {
    if (err instanceof ArchiveError) throw err;
    throw new ArchiveError("CORRUPT", "This ZIP file appears to be corrupted or incomplete. Try downloading it again.");
  }
  for (const [name, data] of Object.entries(files)) {
    const path = safePath(name);
    if (path && data.length <= LIMITS.maxJsonFileBytes) result.json.push({ path, bytes: data });
  }
  return result;
}

const MAX_IMAGE_BYTES = 6 * 1024 ** 2;

/** Detect JPEG / PNG / WebP by magic bytes. Returns the MIME type or null. */
export function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

/**
 * Inflate exactly one image entry (the owner's profile photo) from an archive.
 * The path is matched as a suffix because exports are often wrapped in an extra folder.
 * Size and compression ratio are capped; the bytes must really be an image.
 */
export function extractImageEntry(bytes: Uint8Array, wanted: string): { type: string; data: Uint8Array } | null {
  const want = safePath(wanted)?.toLowerCase();
  if (!want) return null;
  let files: Record<string, Uint8Array>;
  try {
    let picked = false;
    files = unzipSync(bytes, {
      filter: (f) => {
        if (picked) return false;
        const p = safePath(f.name)?.toLowerCase();
        if (!p || !(p === want || p.endsWith("/" + want))) return false;
        if (f.originalSize > MAX_IMAGE_BYTES || (f.size > 0 && f.originalSize / f.size > LIMITS.maxRatio)) return false;
        picked = true;
        return true;
      },
    });
  } catch {
    return null;
  }
  const data = Object.values(files)[0];
  if (!data || data.length > MAX_IMAGE_BYTES) return null;
  const type = sniffImage(data);
  return type ? { type, data } : null;
}

function concat(chunks: Uint8Array[], size: number): Uint8Array {
  if (chunks.length === 1) return chunks[0];
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
