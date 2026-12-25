import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createReadStream } from "node:fs";
import { createInflateRaw } from "node:zlib";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const UTF8 = new TextDecoder("utf-8", { fatal: true });
const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[index] = value >>> 0;
}

function crc32Update(crc, buffer) {
  let value = crc;
  for (const byte of buffer) value = CRC_TABLE[(value ^ byte) & 0xff] ^ (value >>> 8);
  return value >>> 0;
}

function fail(message, code = "ZIP_ARCHIVE_INVALID", statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function safeEntryPath(rawName) {
  if (!rawName || rawName.includes("\\0")) throw fail("ZIP contains an empty or invalid entry path.");
  const normalized = rawName.replace(/\\\\/g, "/");
  if (normalized.startsWith("/") || normalized.startsWith("//") || /^[a-zA-Z]:/.test(normalized)) {
    throw fail("ZIP contains an absolute entry path.", "ZIP_ENTRY_PATH_UNSAFE");
  }
  const isDirectory = normalized.endsWith("/");
  const parts = normalized.split("/");
  if (isDirectory) parts.pop();
  if (parts.join("/").length > 240 || parts.length > 30 || !parts.length || parts.some((part) => !part || part === "." || part === ".." || part.includes(":"))) {
    throw fail("ZIP contains a traversal or invalid entry path.", "ZIP_ENTRY_PATH_UNSAFE");
  }
  return { relativePath: parts.join(path.sep), isDirectory };
}

async function readExact(handle, length, position) {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await handle.read(buffer, 0, length, position);
  if (bytesRead !== length) throw fail("ZIP archive is truncated.");
  return buffer;
}

async function readDirectory(handle, archiveSize, limits) {
  const tailLength = Math.min(archiveSize, 22 + 0xffff);
  const tail = await readExact(handle, tailLength, archiveSize - tailLength);
  let eocdOffset = -1;
  for (let offset = tail.length - 22; offset >= 0; offset -= 1) {
    if (tail.readUInt32LE(offset) === EOCD_SIGNATURE) {
      const commentLength = tail.readUInt16LE(offset + 20);
      if (offset + 22 + commentLength === tail.length) { eocdOffset = offset; break; }
    }
  }
  if (eocdOffset < 0) throw fail("ZIP end-of-central-directory record was not found.");
  const eocd = tail.subarray(eocdOffset);
  const diskNumber = eocd.readUInt16LE(4);
  const centralDisk = eocd.readUInt16LE(6);
  const entriesOnDisk = eocd.readUInt16LE(8);
  const entryCount = eocd.readUInt16LE(10);
  const centralSize = eocd.readUInt32LE(12);
  const centralOffset = eocd.readUInt32LE(16);
  if (diskNumber !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) {
    throw fail("Multi-disk ZIP archives are not supported.", "ZIP_ARCHIVE_UNSUPPORTED");
  }
  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw fail("ZIP64 archives are not supported by this extraction utility yet.", "ZIP_ARCHIVE_UNSUPPORTED");
  }
  if (entryCount > limits.maxEntries) throw fail("ZIP contains too many entries.", "ZIP_ENTRY_LIMIT_EXCEEDED", 413);
  const absoluteEocd = archiveSize - tailLength + eocdOffset;
  if (centralOffset + centralSize > absoluteEocd || centralOffset + centralSize > archiveSize) {
    throw fail("ZIP central directory is outside the archive.");
  }
  const central = await readExact(handle, centralSize, centralOffset);
  const entries = [];
  let cursor = 0;
  let declaredTotalBytes = 0;
  const seenPaths = new Set();
  while (cursor < central.length) {
    if (cursor + 46 > central.length || central.readUInt32LE(cursor) !== CENTRAL_SIGNATURE) {
      throw fail("ZIP central directory entry is invalid.");
    }
    const flags = central.readUInt16LE(cursor + 8);
    const method = central.readUInt16LE(cursor + 10);
    const crc = central.readUInt32LE(cursor + 16);
    const compressedSize = central.readUInt32LE(cursor + 20);
    const uncompressedSize = central.readUInt32LE(cursor + 24);
    const nameLength = central.readUInt16LE(cursor + 28);
    const extraLength = central.readUInt16LE(cursor + 30);
    const commentLength = central.readUInt16LE(cursor + 32);
    const diskStart = central.readUInt16LE(cursor + 34);
    const externalAttributes = central.readUInt32LE(cursor + 38);
    const localOffset = central.readUInt32LE(cursor + 42);
    const end = cursor + 46 + nameLength + extraLength + commentLength;
    if (end > central.length) throw fail("ZIP central directory entry is truncated.");
    if (diskStart !== 0 || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw fail("ZIP64 or split-volume entries are not supported.", "ZIP_ARCHIVE_UNSUPPORTED");
    }
    if (flags & (0x0001 | 0x0020 | 0x0040)) throw fail("Encrypted or patched ZIP entries are not supported.", "ZIP_ENTRY_UNSUPPORTED");
    if (flags & ~(0x0002 | 0x0004 | 0x0008 | 0x0800)) throw fail("ZIP entry uses unsupported general-purpose flags.", "ZIP_ENTRY_UNSUPPORTED");
    if (method !== 0 && method !== 8) throw fail("ZIP compression method is not supported.", "ZIP_ENTRY_UNSUPPORTED");
    const nameBytes = central.subarray(cursor + 46, cursor + 46 + nameLength);
    let rawName;
    try { rawName = UTF8.decode(nameBytes); }
    catch { throw fail("ZIP entry filename is not valid UTF-8.", "ZIP_ENTRY_PATH_UNSAFE"); }
    const entryPath = safeEntryPath(rawName);
    const unixMode = externalAttributes >>> 16;
    if ((unixMode & 0xf000) === 0xa000) throw fail("ZIP symbolic links are not allowed.", "ZIP_ENTRY_SYMLINK_BLOCKED");
    if (!entryPath.isDirectory) {
      const key = entryPath.relativePath.toLocaleLowerCase("en-US");
      if (seenPaths.has(key)) throw fail("ZIP contains duplicate or case-colliding paths.", "ZIP_ENTRY_DUPLICATE");
      seenPaths.add(key);
      if (uncompressedSize > limits.maxEntryBytes) throw fail("ZIP entry exceeds the per-file extraction limit.", "ZIP_ENTRY_LIMIT_EXCEEDED", 413);
      declaredTotalBytes += uncompressedSize;
      if (declaredTotalBytes > limits.maxTotalBytes) throw fail("ZIP exceeds the total extracted size limit.", "ZIP_TOTAL_LIMIT_EXCEEDED", 413);
      if (uncompressedSize > 0 && (compressedSize === 0 || uncompressedSize / compressedSize > limits.maxCompressionRatio)) {
        throw fail("ZIP entry exceeds the allowed compression ratio.", "ZIP_COMPRESSION_RATIO_EXCEEDED", 413);
      }
    }
    entries.push({ ...entryPath, rawName, flags, method, crc, compressedSize, uncompressedSize, localOffset });
    cursor = end;
  }
  if (cursor !== central.length || entries.length !== entryCount) throw fail("ZIP central directory size or entry count is inconsistent.");
  return entries;
}

async function getEntryDataOffset(handle, entry, centralOffset) {
  const header = await readExact(handle, 30, entry.localOffset);
  if (header.readUInt32LE(0) !== LOCAL_SIGNATURE) throw fail("ZIP local file header is invalid.");
  const flags = header.readUInt16LE(6);
  const method = header.readUInt16LE(8);
  const nameLength = header.readUInt16LE(26);
  const extraLength = header.readUInt16LE(28);
  if (method !== entry.method || (flags & 0x0001)) throw fail("ZIP local and central headers do not match.");
  const dataOffset = entry.localOffset + 30 + nameLength + extraLength;
  if (dataOffset + entry.compressedSize > centralOffset) throw fail("ZIP entry data overlaps the central directory.");
  const localName = await readExact(handle, nameLength, entry.localOffset + 30);
  if (!localName.equals(Buffer.from(entry.rawName, "utf8"))) throw fail("ZIP local and central filenames do not match.");
  return dataOffset;
}

function createIntegrityTransform(entry, limits, state) {
  let crc = 0xffffffff;
  let bytes = 0;
  return new Transform({
    transform(chunk, encoding, callback) {
      bytes += chunk.length;
      state.totalBytes += chunk.length;
      if (bytes > limits.maxEntryBytes || state.totalBytes > limits.maxTotalBytes) {
        callback(fail("ZIP expanded beyond the configured extraction limit.", "ZIP_TOTAL_LIMIT_EXCEEDED", 413));
        return;
      }
      crc = crc32Update(crc, chunk);
      callback(null, chunk);
    },
    flush(callback) {
      const actualCrc = (crc ^ 0xffffffff) >>> 0;
      if (bytes !== entry.uncompressedSize || actualCrc !== entry.crc) {
        callback(fail("ZIP entry size or CRC validation failed.", "ZIP_ENTRY_INTEGRITY_FAILED"));
        return;
      }
      callback();
    },
  });
}

export function createZipExtractionUtility({
  tempRoot = path.join(os.tmpdir(), "universal-ai-assistant", "zip-extractions"),
  fileSystem = fs,
  limits: customLimits = {},
} = {}) {
  const limits = Object.freeze({
    maxArchiveBytes: 40 * 1024 * 1024,
    maxEntries: 5000,
    maxEntryBytes: 50 * 1024 * 1024,
    maxTotalBytes: 250 * 1024 * 1024,
    maxCompressionRatio: 100,
    ...customLimits,
  });
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value < 1) throw new TypeError(`ZIP extraction limit ${name} must be a positive safe integer.`);
  }

  async function extract({ archivePath, extractionId = randomUUID() } = {}) {
    if (typeof archivePath !== "string" || !archivePath.trim()) throw new TypeError("A ZIP archive path is required.");
    if (!/^[0-9a-f-]{36}$/i.test(extractionId)) throw new TypeError("A valid extraction id is required.");
    const sourcePath = path.resolve(archivePath);
    const sourceStat = await fileSystem.stat(sourcePath);
    if (!sourceStat.isFile()) throw fail("ZIP archive path must refer to a regular file.");
    if (sourceStat.size < 22) throw fail("ZIP archive is too small to be valid.");
    if (sourceStat.size > limits.maxArchiveBytes) throw fail("ZIP archive exceeds the upload size limit.", "ZIP_ARCHIVE_TOO_LARGE", 413);

    await fileSystem.mkdir(tempRoot, { recursive: true, mode: 0o700 });
    const realTempRoot = await fileSystem.realpath(tempRoot);
    const outputRoot = path.join(realTempRoot, `zip-${extractionId}`);
    await fileSystem.mkdir(outputRoot, { mode: 0o700 });
    const handle = await fileSystem.open(sourcePath, "r");
    let completed = false;
    try {
      const entries = await readDirectory(handle, sourceStat.size, limits);
      const centralOffset = (() => {
        // The central directory begins at the first local-independent directory record.
        // readDirectory has already validated its range; derive the offset from the EOCD.
        return null;
      })();
      const tailLength = Math.min(sourceStat.size, 22 + 0xffff);
      const tail = await readExact(handle, tailLength, sourceStat.size - tailLength);
      let eocd = -1;
      for (let offset = tail.length - 22; offset >= 0; offset -= 1) {
        if (tail.readUInt32LE(offset) === EOCD_SIGNATURE && offset + 22 + tail.readUInt16LE(offset + 20) === tail.length) { eocd = offset; break; }
      }
      if (eocd < 0) throw fail("ZIP end-of-central-directory record was not found.");
      const directoryOffset = tail.readUInt32LE(eocd + 16);
      const state = { totalBytes: 0 };
      const written = [];
      for (const entry of entries) {
        const targetPath = path.resolve(outputRoot, entry.relativePath);
        if (!isInside(outputRoot, targetPath)) throw fail("ZIP entry resolves outside the extraction directory.", "ZIP_ENTRY_PATH_UNSAFE");
        if (entry.isDirectory) {
          await fileSystem.mkdir(targetPath, { recursive: true, mode: 0o700 });
          continue;
        }
        const parent = path.dirname(targetPath);
        await fileSystem.mkdir(parent, { recursive: true, mode: 0o700 });
        const relativeParent = path.relative(outputRoot, parent);
        let current = outputRoot;
        for (const part of relativeParent.split(path.sep).filter(Boolean)) {
          current = path.join(current, part);
          const stat = await fileSystem.lstat(current);
          if (!stat.isDirectory() || stat.isSymbolicLink()) throw fail("ZIP extraction encountered an unsafe directory.", "ZIP_ENTRY_PATH_UNSAFE");
        }
        const dataOffset = await getEntryDataOffset(handle, entry, directoryOffset);
        const source = entry.compressedSize > 0\n          ? createReadStream(sourcePath, { start: dataOffset, end: dataOffset + entry.compressedSize - 1 })\n          : Readable.from([]);
        const decoder = entry.method === 8 ? createInflateRaw() : new Transform({ transform(chunk, encoding, callback) { callback(null, chunk); } });
        const integrity = createIntegrityTransform(entry, limits, state);
        const destination = await fileSystem.open(targetPath, "wx", 0o600);
        try {
          const output = destination.createWriteStream({ autoClose: true });
          await pipeline(source, decoder, integrity, output);
        } catch (error) {
          await destination.close().catch(() => {});
          throw error;
        }
        written.push({ path: entry.relativePath.split(path.sep).join("/"), sizeBytes: entry.uncompressedSize });
      }
      const realOutput = await fileSystem.realpath(outputRoot);
      if (!isInside(realTempRoot, realOutput)) throw fail("Extraction directory resolved outside the configured temporary root.");
      completed = true;
      return Object.freeze({
        extractionId,
        extractionPath: realOutput,
        files: written,
        fileCount: written.length,
        totalExtractedBytes: state.totalBytes,
        cleanup: async () => fileSystem.rm(realOutput, { recursive: true, force: true }),
      });
    } finally {
      await handle.close().catch(() => {});
      if (!completed) await fileSystem.rm(outputRoot, { recursive: true, force: true }).catch(() => {});
    }
  }

  return Object.freeze({ extract, limits });
}
