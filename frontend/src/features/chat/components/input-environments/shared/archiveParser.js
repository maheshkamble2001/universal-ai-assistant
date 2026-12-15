const MAX_EXPANDED_BYTES = 150 * 1024 * 1024;
const MAX_ENTRIES = 500;

function safePath(path) {
  const normalized = String(path || "").split(String.fromCharCode(92)).join("/").replace(/^\.\//, "");
  if (!normalized || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) return false;
  return !normalized.split("/").some((part) => part === ".." || part === "");
}

function readNullTerminated(bytes) {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end < 0 ? bytes : bytes.subarray(0, end));
}

function parseTar(bytes) {
  const entries = [];
  let offset = 0;
  let expandedTotal = 0;
  while (offset + 512 <= bytes.length && entries.length < MAX_ENTRIES) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const checksumField = readNullTerminated(header.subarray(148, 156)).trim();
    const storedChecksum = Number.parseInt(checksumField, 8);
    let calculatedChecksum = 0;
    for (let index = 0; index < 512; index += 1) calculatedChecksum += index >= 148 && index < 156 ? 32 : header[index];
    if (!Number.isFinite(storedChecksum) || storedChecksum !== calculatedChecksum) throw new Error("TAR header checksum is invalid; the archive may be damaged.");
    const name = readNullTerminated(header.subarray(0, 100));
    const prefix = readNullTerminated(header.subarray(345, 500));
    const path = prefix ? prefix + "/" + name : name;
    const sizeText = readNullTerminated(header.subarray(124, 136)).trim();
    if (!/^[0-7]+$/.test(sizeText)) throw new Error("TAR entry has an invalid size field.");
    const size = Number.parseInt(sizeText, 8);
    const type = String.fromCharCode(header[156] || 48);
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const nextOffset = dataStart + Math.ceil(size / 512) * 512;
    if (!Number.isSafeInteger(size) || size < 0 || dataEnd > bytes.length || nextOffset > bytes.length) {
      entries.push({ path: path || "invalid-entry-" + entries.length, size, error: "TAR entry is truncated or has an invalid size." });
      break;
    }
    if (type === "5" || path.endsWith("/")) { offset = nextOffset; continue; }
    if (!safePath(path)) {
      entries.push({ path: path || "unsafe-entry-" + entries.length, size, error: "Unsafe archive path was rejected." });
      offset = nextOffset;
      continue;
    }
    if (type !== "0" && type !== String.fromCharCode(0) && type !== "7") {
      entries.push({ path, size, error: "TAR links, metadata extensions and special entries are not opened for safety." });
      offset = nextOffset;
      continue;
    }
    expandedTotal += size;
    if (size > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (entries.some((entry) => entry.path === path)) {
      entries.push({ path, size, error: "Duplicate TAR path; ambiguous entry was skipped." });
    } else {
      entries.push({ path, size, data: bytes.slice(dataStart, dataEnd) });
    }
    offset = nextOffset;
  }
  if (entries.length >= MAX_ENTRIES) throw new Error("Archive entry limit reached (500 files).");
  return entries;
}

function readU16(view, offset) { return view.getUint16(offset, true); }

function readU32(view, offset) { return view.getUint32(offset, true); }

function decodeZipName(bytes, utf8) {
  if (utf8) return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  let result = "";
  for (const byte of bytes) result += String.fromCharCode(byte);
  return result;
}

async

async function decompress(bytes, format, maxOutput = MAX_EXPANDED_BYTES) {
  if (typeof DecompressionStream === "undefined") throw new Error("This browser does not support archive decompression.");
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxOutput) {
        await reader.cancel();
        throw new Error("Decompressed data exceeds the " + Math.round(maxOutput / (1024 * 1024)) + " MB" + " safety limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return output;
}

function parseZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset -= 1) {
    if (offset + 22 <= bytes.length && readU32(view, offset) === 0x06054b50) {
      const commentLength = readU16(view, offset + 20);
      if (offset + 22 + commentLength === bytes.length) { eocd = offset; break; }
    }
  }
  if (eocd < 0) throw new Error("ZIP directory record was not found or is malformed. ZIP64 archives are not supported.");
  const diskNumber = readU16(view, eocd + 4);
  const directoryDisk = readU16(view, eocd + 6);
  const diskCount = readU16(view, eocd + 8);
  const count = readU16(view, eocd + 10);
  const directorySize = readU32(view, eocd + 12);
  const directoryOffset = readU32(view, eocd + 16);
  const directoryEnd = directoryOffset + directorySize;
  if (diskNumber || directoryDisk || diskCount !== count) throw new Error("Multi-disk ZIP archives are not supported.");
  if (count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) throw new Error("ZIP64 archives are not supported.");
  if (count > MAX_ENTRIES) throw new Error("This archive contains too many entries (limit: 500).");
  if (directoryEnd > eocd || directoryOffset > bytes.length) throw new Error("ZIP central directory is malformed.");
  const entries = [];
  const seenPaths = new Set();
  let cursor = directoryOffset;
  let expandedTotal = 0;
  let compressedTotal = 0;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > directoryEnd || readU32(view, cursor) !== 0x02014b50) throw new Error("ZIP central directory entry is truncated or invalid.");
    const flags = readU16(view, cursor + 8);
    const method = readU16(view, cursor + 10);
    const compressedSize = readU32(view, cursor + 20);
    const expandedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const localOffset = readU32(view, cursor + 42);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > directoryEnd) throw new Error("ZIP central directory record exceeds its declared boundary.");
    const name = decodeZipName(bytes.subarray(cursor + 46, cursor + 46 + nameLength), Boolean(flags & 0x800));
    cursor = recordEnd;
    if (!safePath(name) || name.endsWith("/")) continue;
    if (seenPaths.has(name)) {
      entries.push({ path: name, size: expandedSize, error: "Duplicate archive path; ambiguous entry was skipped." });
      continue;
    }
    seenPaths.add(name);
    if (compressedSize === 0xffffffff || expandedSize === 0xffffffff || localOffset === 0xffffffff) {
      entries.push({ path: name, size: expandedSize, error: "ZIP64 entry is not supported." });
      continue;
    }
    if (flags & 1) { entries.push({ path: name, size: expandedSize, error: "Encrypted ZIP entries are not supported." }); continue; }
    if (flags & 0x40) { entries.push({ path: name, size: expandedSize, error: "Strongly encrypted ZIP entries are not supported." }); continue; }
    expandedTotal += expandedSize;
    compressedTotal += compressedSize;
    if (expandedSize > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (compressedTotal > MAX_ARCHIVE_BYTES) throw new Error("Total compressed entry data exceeds the archive safety limit.");
    if (localOffset + 30 > directoryOffset || readU32(view, localOffset) !== 0x04034b50) {
      entries.push({ path: name, size: expandedSize, error: "Invalid local file record." });
      continue;
    }
    const localNameLength = readU16(view, localOffset + 26);
    const localExtraLength = readU16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    const localName = decodeZipName(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength), Boolean(flags & 0x800));
    if (localName !== name || dataEnd > directoryOffset || dataEnd < dataStart) {
      entries.push({ path: name, size: expandedSize, error: "ZIP entry boundaries or local filename are invalid." });
      continue;
    }
    entries.push({ path: name, size: expandedSize, method, compressed: bytes.subarray(dataStart, dataEnd) });
  }
  if (cursor !== directoryEnd) throw new Error("ZIP central directory size does not match its entries.");
  return Promise.all(entries.map(async (entry) => {
    if (entry.error) return entry;
    try {
      let data;
      if (entry.method === 0) data = entry.compressed;
      else if (entry.method === 8) data = await decompress(entry.compressed, "deflate-raw", entry.size);
      else return { ...entry, error: "Unsupported ZIP compression method: " + entry.method };
      if (data.byteLength !== entry.size) return { ...entry, error: "Expanded size does not match the ZIP directory record." };
      return { ...entry, data };
    } catch (error) { return { ...entry, error: error?.message || "Unable to decompress this entry." }; }
  }));
}

function readU16(view, offset) { return view.getUint16(offset, true); }
function readU32(view, offset) { return view.getUint32(offset, true); }

async function decompress(bytes, format, maxOutput = MAX_EXPANDED_BYTES) {
  if (typeof DecompressionStream === "undefined") throw new Error("This browser does not support archive decompression.");
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxOutput) {
        await reader.cancel();
        throw new Error("Decompressed data exceeds the " + Math.round(maxOutput / (1024 * 1024)) + " MB" + " safety limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return output;
}

function decodeZipName(bytes, utf8) {
  if (utf8) return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  let result = "";
  for (const byte of bytes) result += String.fromCharCode(byte);
  return result;
}

async

function parseZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset -= 1) {
    if (offset + 22 <= bytes.length && readU32(view, offset) === 0x06054b50) {
      const commentLength = readU16(view, offset + 20);
      if (offset + 22 + commentLength === bytes.length) { eocd = offset; break; }
    }
  }
  if (eocd < 0) throw new Error("ZIP directory record was not found or is malformed. ZIP64 archives are not supported.");
  const diskNumber = readU16(view, eocd + 4);
  const directoryDisk = readU16(view, eocd + 6);
  const diskCount = readU16(view, eocd + 8);
  const count = readU16(view, eocd + 10);
  const directorySize = readU32(view, eocd + 12);
  const directoryOffset = readU32(view, eocd + 16);
  const directoryEnd = directoryOffset + directorySize;
  if (diskNumber || directoryDisk || diskCount !== count) throw new Error("Multi-disk ZIP archives are not supported.");
  if (count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) throw new Error("ZIP64 archives are not supported.");
  if (count > MAX_ENTRIES) throw new Error("This archive contains too many entries (limit: 500).");
  if (directoryEnd > eocd || directoryOffset > bytes.length) throw new Error("ZIP central directory is malformed.");
  const entries = [];
  const seenPaths = new Set();
  let cursor = directoryOffset;
  let expandedTotal = 0;
  let compressedTotal = 0;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > directoryEnd || readU32(view, cursor) !== 0x02014b50) throw new Error("ZIP central directory entry is truncated or invalid.");
    const flags = readU16(view, cursor + 8);
    const method = readU16(view, cursor + 10);
    const compressedSize = readU32(view, cursor + 20);
    const expandedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const localOffset = readU32(view, cursor + 42);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > directoryEnd) throw new Error("ZIP central directory record exceeds its declared boundary.");
    const name = decodeZipName(bytes.subarray(cursor + 46, cursor + 46 + nameLength), Boolean(flags & 0x800));
    cursor = recordEnd;
    if (!safePath(name) || name.endsWith("/")) continue;
    if (seenPaths.has(name)) {
      entries.push({ path: name, size: expandedSize, error: "Duplicate archive path; ambiguous entry was skipped." });
      continue;
    }
    seenPaths.add(name);
    if (compressedSize === 0xffffffff || expandedSize === 0xffffffff || localOffset === 0xffffffff) {
      entries.push({ path: name, size: expandedSize, error: "ZIP64 entry is not supported." });
      continue;
    }
    if (flags & 1) { entries.push({ path: name, size: expandedSize, error: "Encrypted ZIP entries are not supported." }); continue; }
    if (flags & 0x40) { entries.push({ path: name, size: expandedSize, error: "Strongly encrypted ZIP entries are not supported." }); continue; }
    expandedTotal += expandedSize;
    compressedTotal += compressedSize;
    if (expandedSize > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (compressedTotal > MAX_ARCHIVE_BYTES) throw new Error("Total compressed entry data exceeds the archive safety limit.");
    if (localOffset + 30 > directoryOffset || readU32(view, localOffset) !== 0x04034b50) {
      entries.push({ path: name, size: expandedSize, error: "Invalid local file record." });
      continue;
    }
    const localNameLength = readU16(view, localOffset + 26);
    const localExtraLength = readU16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    const localName = decodeZipName(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength), Boolean(flags & 0x800));
    if (localName !== name || dataEnd > directoryOffset || dataEnd < dataStart) {
      entries.push({ path: name, size: expandedSize, error: "ZIP entry boundaries or local filename are invalid." });
      continue;
    }
    entries.push({ path: name, size: expandedSize, method, compressed: bytes.subarray(dataStart, dataEnd) });
  }
  if (cursor !== directoryEnd) throw new Error("ZIP central directory size does not match its entries.");
  return Promise.all(entries.map(async (entry) => {
    if (entry.error) return entry;
    try {
      let data;
      if (entry.method === 0) data = entry.compressed;
      else if (entry.method === 8) data = await decompress(entry.compressed, "deflate-raw", entry.size);
      else return { ...entry, error: "Unsupported ZIP compression method: " + entry.method };
      if (data.byteLength !== entry.size) return { ...entry, error: "Expanded size does not match the ZIP directory record." };
      return { ...entry, data };
    } catch (error) { return { ...entry, error: error?.message || "Unable to decompress this entry." }; }
  }));
}
function readNullTerminated(bytes) {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end < 0 ? bytes : bytes.subarray(0, end));
}

function parseTar(bytes) {
  const entries = [];
  let offset = 0;
  let expandedTotal = 0;
  while (offset + 512 <= bytes.length && entries.length < MAX_ENTRIES) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const checksumField = readNullTerminated(header.subarray(148, 156)).trim();
    const storedChecksum = Number.parseInt(checksumField, 8);
    let calculatedChecksum = 0;
    for (let index = 0; index < 512; index += 1) calculatedChecksum += index >= 148 && index < 156 ? 32 : header[index];
    if (!Number.isFinite(storedChecksum) || storedChecksum !== calculatedChecksum) throw new Error("TAR header checksum is invalid; the archive may be damaged.");
    const name = readNullTerminated(header.subarray(0, 100));
    const prefix = readNullTerminated(header.subarray(345, 500));
    const path = prefix ? prefix + "/" + name : name;
    const sizeText = readNullTerminated(header.subarray(124, 136)).trim();
    if (!/^[0-7]+$/.test(sizeText)) throw new Error("TAR entry has an invalid size field.");
    const size = Number.parseInt(sizeText, 8);
    const type = String.fromCharCode(header[156] || 48);
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const nextOffset = dataStart + Math.ceil(size / 512) * 512;
    if (!Number.isSafeInteger(size) || size < 0 || dataEnd > bytes.length || nextOffset > bytes.length) {
      entries.push({ path: path || "invalid-entry-" + entries.length, size, error: "TAR entry is truncated or has an invalid size." });
      break;
    }
    if (type === "5" || path.endsWith("/")) { offset = nextOffset; continue; }
    if (!safePath(path)) {
      entries.push({ path: path || "unsafe-entry-" + entries.length, size, error: "Unsafe archive path was rejected." });
      offset = nextOffset;
      continue;
    }
    if (type !== "0" && type !== String.fromCharCode(0) && type !== "7") {
      entries.push({ path, size, error: "TAR links, metadata extensions and special entries are not opened for safety." });
      offset = nextOffset;
      continue;
    }
    expandedTotal += size;
    if (size > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (entries.some((entry) => entry.path === path)) {
      entries.push({ path, size, error: "Duplicate TAR path; ambiguous entry was skipped." });
    } else {
      entries.push({ path, size, data: bytes.slice(dataStart, dataEnd) });
    }
    offset = nextOffset;
  }
  if (entries.length >= MAX_ENTRIES) throw new Error("Archive entry limit reached (500 files).");
  return entries;
}

export { parseTar, parseZip, safePath };
