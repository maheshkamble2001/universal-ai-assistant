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

export { parseTar, safePath };
