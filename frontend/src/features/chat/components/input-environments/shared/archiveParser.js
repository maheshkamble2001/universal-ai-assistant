const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 150 * 1024 * 1024;
const MAX_ENTRIES = 500;

function safePath(path) {
  const normalized = String(path || "").split(String.fromCharCode(92)).join("/").replace(/^\.\//, "");
  if (!normalized || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized) || /[\u0000-\u001f\u007f]/.test(normalized)) return false;
  return !normalized.split("/").some((part) => part === ".." || part === "");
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

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function decodeZipName(bytes, utf8, extraBytes = new Uint8Array()) {
  let unicodeName;
  let extraOffset = 0;
  while (extraOffset < extraBytes.length) {
    if (extraOffset + 4 > extraBytes.length) throw new Error("ZIP filename extra field is truncated.");
    const extraView = new DataView(extraBytes.buffer, extraBytes.byteOffset + extraOffset, extraBytes.length - extraOffset);
    const fieldId = readU16(extraView, 0);
    const fieldLength = readU16(extraView, 2);
    const fieldStart = extraOffset + 4;
    const fieldEnd = fieldStart + fieldLength;
    if (fieldEnd > extraBytes.length) throw new Error("ZIP filename extra field exceeds its declared boundary.");
    if (fieldId === 0x7075) {
      if (fieldLength < 5) throw new Error("ZIP Unicode Path extra field is malformed.");
      if (extraBytes[fieldStart] === 1) {
        const storedCrc = new DataView(extraBytes.buffer, extraBytes.byteOffset + fieldStart + 1, 4).getUint32(0, true);
        if (storedCrc === crc32(bytes)) {
          try { unicodeName = new TextDecoder("utf-8", { fatal: true }).decode(extraBytes.subarray(fieldStart + 5, fieldEnd)); }
          catch { throw new Error("ZIP Unicode Path extra field contains invalid UTF-8."); }
        }
      }
    }
    extraOffset = fieldEnd;
  }
  if (utf8) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { throw new Error("ZIP entry filename contains invalid UTF-8 bytes."); }
  }
  if (unicodeName !== undefined) return unicodeName;
  const cp437High = "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";
  let result = "";
  for (const byte of bytes) result += byte < 0x80 ? String.fromCharCode(byte) : cp437High[byte - 0x80];
  return result;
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
  const localRanges = [];
  let cursor = directoryOffset;
  let expandedTotal = 0;
  let compressedTotal = 0;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > directoryEnd || readU32(view, cursor) !== 0x02014b50) throw new Error("ZIP central directory entry is truncated or invalid.");
    const versionMadeBy = readU16(view, cursor + 4);
    const hostSystem = versionMadeBy >>> 8;
    const externalAttributes = readU32(view, cursor + 38);
    const unixMode = (externalAttributes >>> 16) & 0xffff;
    const unixFileType = unixMode & 0xf000;
    const flags = readU16(view, cursor + 8);
    const method = readU16(view, cursor + 10);
    const expectedCrc = readU32(view, cursor + 16);
    const compressedSize = readU32(view, cursor + 20);
    const expandedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const localOffset = readU32(view, cursor + 42);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > directoryEnd) throw new Error("ZIP central directory record exceeds its declared boundary.");
    const rawName = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const centralExtra = bytes.subarray(cursor + 46 + nameLength, cursor + 46 + nameLength + extraLength);
    const name = decodeZipName(rawName, Boolean(flags & 0x800), centralExtra);
    cursor = recordEnd;
    if (!safePath(name) || name.endsWith("/")) continue;
    if (hostSystem === 3 && [0xa000, 0x6000, 0x2000, 0x1000, 0xc000].includes(unixFileType)) {
      entries.push({ path: name, size: expandedSize, error: "ZIP symbolic links and special file entries are not opened for safety." });
      continue;
    }
    if (seenPaths.has(name)) {
      const previous = entries.find((entry) => entry.path === name);
      if (previous) {
        previous.error = "Duplicate archive path; all entries with this path were rejected as ambiguous.";
        delete previous.compressed;
        delete previous.data;
      }
      entries.push({ path: name, size: expandedSize, error: "Duplicate archive path; all entries with this path were rejected as ambiguous." });
      continue;
    }
    seenPaths.add(name);
    if (compressedSize === 0xffffffff || expandedSize === 0xffffffff || localOffset === 0xffffffff) {
      entries.push({ path: name, size: expandedSize, error: "ZIP64 entry is not supported." });
      continue;
    }
    if (flags & (1 | 0x40 | 0x2000)) { entries.push({ path: name, size: expandedSize, error: "Encrypted ZIP entries are not supported." }); continue; }
    const supportedFlags = 0x0808 | (method === 8 ? 0x0006 : 0);
    if (flags & ~supportedFlags) { entries.push({ path: name, size: expandedSize, error: "ZIP entry uses unsupported general-purpose flags." }); continue; }
    expandedTotal += expandedSize;
    compressedTotal += compressedSize;
    if (expandedSize > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (compressedTotal > MAX_ARCHIVE_BYTES) throw new Error("Total compressed entry data exceeds the archive safety limit.");
    if (localOffset + 30 > directoryOffset || readU32(view, localOffset) !== 0x04034b50) {
      entries.push({ path: name, size: expandedSize, error: "Invalid local file record." });
      continue;
    }
    const localFlags = readU16(view, localOffset + 6);
    const localMethod = readU16(view, localOffset + 8);
    const localCrc = readU32(view, localOffset + 14);
    const localCompressedSize = readU32(view, localOffset + 18);
    const localExpandedSize = readU32(view, localOffset + 22);
    const localNameLength = readU16(view, localOffset + 26);
    const localExtraLength = readU16(view, localOffset + 28);
    const localHeaderEnd = localOffset + 30 + localNameLength + localExtraLength;
    const dataStart = localHeaderEnd;
    const dataEnd = dataStart + compressedSize;
    const usesDataDescriptor = Boolean(flags & 0x08);
    const localRawName = bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength);
    const centralRawName = rawName;
    const localNameMatches = localRawName.length === centralRawName.length && localRawName.every((byte, byteIndex) => byte === centralRawName[byteIndex]);
    let localRecordEnd = dataEnd;
    let metadataValid = usesDataDescriptor
      ? [0, expectedCrc].includes(localCrc) && [0, compressedSize].includes(localCompressedSize) && [0, expandedSize].includes(localExpandedSize)
      : localCrc === expectedCrc && localCompressedSize === compressedSize && localExpandedSize === expandedSize;
    if (usesDataDescriptor) {
      const descriptorMatches = (descriptorOffset) =>
        descriptorOffset + 12 <= directoryOffset
        && readU32(view, descriptorOffset) === expectedCrc
        && readU32(view, descriptorOffset + 4) === compressedSize
        && readU32(view, descriptorOffset + 8) === expandedSize;
      const unsignedDescriptorValid = descriptorMatches(dataEnd);
      const signedDescriptorValid = dataEnd + 4 <= directoryOffset
        && readU32(view, dataEnd) === 0x08074b50
        && descriptorMatches(dataEnd + 4);
      if (unsignedDescriptorValid) {
        localRecordEnd = dataEnd + 12;
      } else if (signedDescriptorValid) {
        localRecordEnd = dataEnd + 16;
      } else {
        metadataValid = false;
      }
    }
    if (localFlags !== flags || localMethod !== method || !localNameMatches || !metadataValid || localHeaderEnd > directoryOffset || dataEnd > directoryOffset || dataEnd < dataStart) {
      entries.push({ path: name, size: expandedSize, error: "ZIP entry boundaries or local filename are invalid." });
      continue;
    }
    localRanges.push({ start: localOffset, end: localRecordEnd, path: name });
    entries.push({ path: name, size: expandedSize, method, expectedCrc, compressed: bytes.subarray(dataStart, dataEnd) });
  }
  if (cursor !== directoryEnd) throw new Error("ZIP central directory size does not match its entries.");
  localRanges.sort((left, right) => left.start - right.start);
  for (let index = 1; index < localRanges.length; index += 1) {
    if (localRanges[index].start < localRanges[index - 1].end) {
      throw new Error("ZIP local file records or compressed data overlap.");
    }
  }
  return Promise.all(entries.map(async (entry) => {
    if (entry.error) return entry;
    try {
      let data;
      if (entry.method === 0) data = entry.compressed;
      else if (entry.method === 8) data = await decompress(entry.compressed, "deflate-raw", entry.size);
      else return { ...entry, error: "Unsupported ZIP compression method: " + entry.method };
      if (data.byteLength !== entry.size) return { ...entry, error: "Expanded size does not match the ZIP directory record." };
      if (crc32(data) !== entry.expectedCrc) return { ...entry, error: "ZIP entry CRC32 checksum is invalid." };
      return { ...entry, data };
    } catch (error) { return { ...entry, error: error?.message || "Unable to decompress this entry." }; }
  }));
}
function readNullTerminated(bytes) {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end < 0 ? bytes : bytes.subarray(0, end));
}

function parsePaxPath(data) {
  let offset = 0;
  let path;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  while (offset < data.length) {
    const space = data.indexOf(32, offset);
    if (space < 0) throw new Error("TAR PAX metadata contains a malformed record length.");
    const lengthText = new TextDecoder().decode(data.subarray(offset, space));
    if (!/^[1-9][0-9]*$/.test(lengthText)) throw new Error("TAR PAX metadata contains an invalid record length.");
    const length = Number(lengthText);
    const end = offset + length;
    if (!Number.isSafeInteger(length) || end > data.length || data[end - 1] !== 10) {
      throw new Error("TAR PAX metadata record exceeds its declared boundary.");
    }
    const record = decoder.decode(data.subarray(space + 1, end - 1));
    const separator = record.indexOf("=");
    if (separator <= 0) throw new Error("TAR PAX metadata record is missing its key/value separator.");
    if (record.slice(0, separator) === "path") path = record.slice(separator + 1);
    offset = end;
  }
  return path;
}

function parseTar(bytes) {
  const entries = [];
  let offset = 0;
  let expandedTotal = 0;
  let terminated = false;
  let pendingPath;
  let globalPath;
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      terminated = true;
      break;
    }
    if (entries.length >= MAX_ENTRIES) throw new Error("Archive entry limit reached (500 files).");
    const checksumField = readNullTerminated(header.subarray(148, 156)).trim();
    const storedChecksum = Number.parseInt(checksumField, 8);
    let calculatedChecksum = 0;
    for (let index = 0; index < 512; index += 1) calculatedChecksum += index >= 148 && index < 156 ? 32 : header[index];
    if (!Number.isFinite(storedChecksum) || storedChecksum !== calculatedChecksum) throw new Error("TAR header checksum is invalid; the archive may be damaged.");
    const name = readNullTerminated(header.subarray(0, 100));
    const prefix = readNullTerminated(header.subarray(345, 500));
    let path = prefix ? prefix + "/" + name : name;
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
    if (type === "x" || type === "g" || type === "L") {
      if (size > 1024 * 1024) throw new Error("TAR extended path metadata exceeds the 1 MB safety limit.");
      const metadata = bytes.subarray(dataStart, dataEnd);
      if (type === "L") {
        const longName = readNullTerminated(metadata);
        if (type === "L") pendingPath = longName;
      } else {
        const paxPath = parsePaxPath(metadata);
        if (paxPath !== undefined) {
          if (type === "g") globalPath = paxPath;
          else pendingPath = paxPath;
        }
      }
      offset = nextOffset;
      continue;
    }
    path = pendingPath ?? globalPath ?? path;
    pendingPath = undefined;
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
    const previous = entries.find((entry) => entry.path === path);
    if (previous) {
      previous.error = "Duplicate TAR path; all entries with this path were rejected as ambiguous.";
      delete previous.data;
      entries.push({ path, size, error: "Duplicate TAR path; all entries with this path were rejected as ambiguous." });
    } else {
      entries.push({ path, size, data: bytes.slice(dataStart, dataEnd) });
    }
    offset = nextOffset;
  }
  const trailingData = bytes.subarray(offset);
  if (!terminated && trailingData.length === 0) {
    throw new Error("TAR archive is missing its end marker.");
  }
  if (trailingData.some((byte) => byte !== 0)) {
    if (terminated) throw new Error("TAR archive contains non-zero data after its end marker.");
    if (!entries[entries.length - 1]?.error?.includes("truncated")) {
      throw new Error("TAR archive ends with a truncated header.");
    }
  }
  return entries;
}


function createZip(inputEntries) {
  const entries = Array.isArray(inputEntries) ? inputEntries : [];
  if (!entries.length) throw new Error("There are no edited files to package.");
  if (entries.length > MAX_ENTRIES) throw new Error("Archive entry limit reached (500 files).");
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  const seen = new Set();
  let offset = 0;
  let expandedTotal = 0;
  for (const entry of entries) {
    const path = String(entry?.path || "");
    const data = entry?.data instanceof Uint8Array ? entry.data : null;
    if (!safePath(path) || path.endsWith("/") || !data) throw new Error("An edited entry has an unsafe path or unavailable data.");
    if (seen.has(path)) throw new Error("Duplicate file paths cannot be packaged safely.");
    seen.add(path);
    const name = encoder.encode(path);
    if (!name.length || name.length > 0xffff) throw new Error("A filename is too long for standard ZIP format.");
    expandedTotal += data.byteLength;
    if (expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Edited files exceed the 150 MB packaging safety limit.");
    const size = data.byteLength;
    if (size > 0xffffffff || offset > 0xffffffff) throw new Error("ZIP64 output is not supported for large files.");
    const checksum = crc32(data);
    const local = new Uint8Array(30 + name.length + size);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, size, true);
    localView.setUint32(22, size, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    localParts.push(local);
    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 0x0314, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, size, true);
    centralView.setUint32(24, size, true);
    centralView.setUint16(28, name.length, true);
    central.set(name, 46);
    centralView.setUint32(42, offset, true);
    centralParts.push(central);
    offset += local.length;
  }
  const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
  if (offset + centralSize + 22 > MAX_ARCHIVE_BYTES) throw new Error("Generated ZIP exceeds the 100 MB archive download limit.");
  if (entries.length > 0xffff || offset > 0xffffffff || centralSize > 0xffffffff) throw new Error("ZIP64 output is not supported.");
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  const output = new Uint8Array(offset + centralSize + end.length);
  let cursor = 0;
  for (const part of localParts) { output.set(part, cursor); cursor += part.length; }
  for (const part of centralParts) { output.set(part, cursor); cursor += part.length; }
  output.set(end, cursor);
  return output;
}


function createTar(inputEntries) {
  const entries = Array.isArray(inputEntries) ? inputEntries : [];
  if (entries.length > MAX_ENTRIES) throw new Error("Archive entry limit reached (500 files).");
  const encoder = new TextEncoder();
  const blocks = [];
  const seen = new Set();
  let expandedTotal = 0;
  const writeText = (target, offset, length, value) => {
    const bytes = encoder.encode(value);
    if (bytes.length > length) throw new Error("A TAR header field is too long.");
    target.set(bytes, offset);
  };
  const writeOctal = (target, offset, length, value) => {
    const text = value.toString(8).padStart(length - 1, "0") + "\0";
    if (text.length > length) throw new Error("A file is too large for standard TAR format.");
    writeText(target, offset, length, text);
  };
  for (const entry of entries) {
    const path = String(entry?.path || "");
    const data = entry?.data instanceof Uint8Array ? entry.data : null;
    if (!safePath(path) || path.endsWith("/") || !data) throw new Error("An entry has an unsafe path or unavailable data.");
    if (seen.has(path)) throw new Error("Duplicate file paths cannot be packaged safely.");
    seen.add(path);
    expandedTotal += data.byteLength;
    if (expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Files exceed the 150 MB TAR packaging safety limit.");
    const pathBytes = encoder.encode(path);
    let name = path;
    let prefix = "";
    if (pathBytes.length > 100) {
      const parts = path.split("/");
      let found = false;
      for (let index = parts.length - 1; index > 0; index -= 1) {
        const candidateName = parts.slice(index).join("/");
        const candidatePrefix = parts.slice(0, index).join("/");
        if (encoder.encode(candidateName).length <= 100 && encoder.encode(candidatePrefix).length <= 155) {
          name = candidateName;
          prefix = candidatePrefix;
          found = true;
          break;
        }
      }
      if (!found) throw new Error("TAR path exceeds the USTAR filename and prefix limits.");
    }
    const header = new Uint8Array(512);
    writeText(header, 0, 100, name);
    writeOctal(header, 100, 8, 0o644);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, data.byteLength);
    writeOctal(header, 136, 12, Math.floor(Date.now() / 1000));
    header.fill(32, 148, 156);
    header[156] = 48;
    writeText(header, 257, 6, "ustar\0");
    writeText(header, 263, 2, "00");
    writeText(header, 265, 32, "user");
    writeText(header, 297, 32, "group");
    if (prefix) writeText(header, 345, 155, prefix);
    let checksum = 0;
    for (const byte of header) checksum += byte;
    writeText(header, 148, 8, checksum.toString(8).padStart(6, "0") + "\0 ");
    blocks.push(header);
    blocks.push(data);
    const padding = (512 - (data.byteLength % 512)) % 512;
    if (padding) blocks.push(new Uint8Array(padding));
  }
  blocks.push(new Uint8Array(1024));
  const total = blocks.reduce((sum, block) => sum + block.byteLength, 0);
  if (total > MAX_ARCHIVE_BYTES) throw new Error("Generated TAR exceeds the 100 MB archive output limit.");
  const output = new Uint8Array(total);
  let offset = 0;
  for (const block of blocks) { output.set(block, offset); offset += block.byteLength; }
  return output;
}

async function compressArchiveData(bytes, format = "gzip", maxOutput = MAX_ARCHIVE_BYTES) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Archive data is unavailable.");
  if (typeof CompressionStream === "undefined") throw new Error("This browser does not support archive compression.");
  const reader = new Blob([bytes]).stream().pipeThrough(new CompressionStream(format)).getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxOutput) {
        await reader.cancel();
        throw new Error("Compressed archive exceeds the 100 MB output safety limit.");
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


function detectArchiveSignature(input, expectedFormat) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array();
  const format = String(expectedFormat || "").toLowerCase();
  if (format === "rar") {
    const rar4 = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00];
    const rar5 = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00];
    const matches = (signature) => bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte);
    return matches(rar5) ? "RAR5" : matches(rar4) ? "RAR4" : "unknown";
  }
  if (format === "7z") {
    const signature = [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c];
    return bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte) ? "7Z" : "unknown";
  }
  return "unknown";
}

export { parseTar, parseZip, createZip, createTar, compressArchiveData, detectArchiveSignature, safePath, decompress as decompressArchiveData, decodeZipName };
