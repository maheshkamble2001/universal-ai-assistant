import { inflateRawSync, gunzipSync } from "node:zlib";

export const DEVELOPER_TEXT_EXTENSIONS = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp", ".hpp", ".cs", ".go", ".rs", ".php", ".rb", ".html", ".css", ".scss", ".vue", ".svelte", ".json", ".xml", ".yaml", ".yml", ".toml", ".ini", ".sql", ".prisma", ".graphql", ".sh", ".bash", ".ps1", ".bat", ".md", ".mdx", ".txt", ".gitignore", ".dockerignore", ".editorconfig", ".npmrc", ".nvmrc", ".properties", ".gradle", ".kt", ".swift", ".dart", ".ipynb"]);
const DEVELOPER_SKIP_DIRS = new Set(["node_modules", ".git", ".svn", ".hg", "dist", "build", "coverage", ".next", ".nuxt", "vendor", "target", ".venv", "venv", "__pycache__", ".idea", ".vscode"]);
export function extractDeveloperProjectTar(archiveBuffer, gzip = false) {
  const maxEntries = 300, maxEntryBytes = 2 * 1024 * 1024, maxExpandedBytes = 20 * 1024 * 1024, maxTextChars = 90_000;
  const tarBuffer = gzip ? gunzipSync(archiveBuffer, { maxOutputLength: maxExpandedBytes + 10 * 1024 * 1024 }) : archiveBuffer;
  if (tarBuffer.length > maxExpandedBytes + 10 * 1024 * 1024) throw Object.assign(new Error("Expanded TAR archive exceeds the 30 MB safety limit."), { code: "CHAT_DEVELOPER_TAR_EXPANSION_LIMIT", statusCode: 413 });
  const sections = [], tree = [], skipped = [];
  let offset = 0, entryCount = 0, expandedBytes = 0, extractedChars = 0, includedFiles = 0;
  const readString = (buffer, start, length) => buffer.subarray(start, start + length).toString("utf8").replace(/\0.*$/s, "").trim();
  const readOctal = (buffer, start, length) => {
    const raw = readString(buffer, start, length).replace(/\s/g, "");
    if (!raw) return 0;
    if (!/^[0-7]+$/.test(raw)) throw Object.assign(new Error("TAR archive contains an invalid numeric field."), { code: "CHAT_DEVELOPER_TAR_INVALID" });
    return Number.parseInt(raw, 8);
  };
  while (offset + 512 <= tarBuffer.length) {
    const header = tarBuffer.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    entryCount += 1;
    if (entryCount > maxEntries) throw Object.assign(new Error("TAR archive exceeds the 300-entry limit."), { code: "CHAT_DEVELOPER_TAR_ENTRY_LIMIT", statusCode: 413 });
    const storedChecksum = readOctal(header, 148, 8);
    let checksum = 0;
    for (let index = 0; index < 512; index += 1) checksum += index >= 148 && index < 156 ? 32 : header[index];
    if (storedChecksum !== checksum) throw Object.assign(new Error("TAR header checksum validation failed."), { code: "CHAT_DEVELOPER_TAR_CHECKSUM_INVALID" });
    const name = readString(header, 0, 100), prefix = readString(header, 345, 155);
    const rawName = (prefix ? prefix + "/" : "") + name;
    const size = readOctal(header, 124, 12), type = String.fromCharCode(header[156] || 48);
    const dataOffset = offset + 512, nextOffset = dataOffset + Math.ceil(size / 512) * 512;
    if (!rawName || rawName.startsWith("/") || /^[a-zA-Z]:/.test(rawName) || rawName.replace(/\\/g, "/").split("/").some((part) => part === ".." || part === ".")) throw Object.assign(new Error("TAR archive contains an unsafe path."), { code: "CHAT_DEVELOPER_TAR_PATH_INVALID" });
    if (nextOffset > tarBuffer.length || size > maxExpandedBytes) throw Object.assign(new Error("TAR entry is truncated or exceeds its expanded size limit."), { code: "CHAT_DEVELOPER_TAR_EXPANSION_LIMIT", statusCode: 413 });
    offset = nextOffset;
    if (type === "5" || rawName.endsWith("/")) continue;
    if (!["0", "\0", "7"].includes(type)) { skipped.push("[link, metadata or special entry excluded]"); continue; }
    const parts = rawName.replace(/\\/g, "/").split("/").filter(Boolean), baseName = parts.at(-1) || "";
    const extension = baseName.startsWith(".") && !baseName.slice(1).includes(".") ? baseName.toLowerCase() : baseName.includes(".") ? baseName.slice(baseName.lastIndexOf(".")).toLowerCase() : "";
    const secretFile = /(^|\/)(\.env(?!\.example$|\.sample$|\.template$)[^/]*|id_rsa|id_ed25519|credentials?(\.json)?|secrets?[^/]*|.*\.(pem|key|p12|pfx|keystore|jks|cer|crt))$/i.test(rawName) || /(^|\/)(secrets?|credentials?)(\/|$)/i.test(rawName);
    const ignoredDirectory = parts.some((part) => DEVELOPER_SKIP_DIRS.has(part.toLowerCase()));
    const allowed = DEVELOPER_TEXT_EXTENSIONS.has(extension) || ["dockerfile", "makefile", "procfile", "gemfile", "rakefile", "license"].includes(baseName.toLowerCase());
    if (secretFile || ignoredDirectory || !allowed) { skipped.push(secretFile ? "[secret file excluded]" : ignoredDirectory ? "[generated/dependency directory excluded]" : "[non-text or unsupported file excluded]"); continue; }
    if (size > maxEntryBytes || expandedBytes + size > maxExpandedBytes) throw Object.assign(new Error("TAR source files exceed safe expanded size limits."), { code: "CHAT_DEVELOPER_TAR_EXPANSION_LIMIT", statusCode: 413 });
    const content = tarBuffer.subarray(dataOffset, dataOffset + size);
    expandedBytes += size;
    let textContent;
    try { textContent = new TextDecoder("utf-8", { fatal: true }).decode(content); } catch { skipped.push("[binary or non-UTF-8 file excluded]"); continue; }
    if (textContent.includes("\u0000")) { skipped.push("[binary file excluded]"); continue; }
    includedFiles += 1; tree.push(rawName);
    const section = "\n\n===== " + rawName + " =====\n" + textContent.slice(0, Math.max(0, maxTextChars - extractedChars));
    sections.push(section); extractedChars += section.length;
    if (extractedChars >= maxTextChars) break;
  }
  if (!includedFiles) throw Object.assign(new Error("TAR archive contains no supported text/code files after excluding secrets and generated folders."), { code: "CHAT_DEVELOPER_TAR_NO_SOURCE" });
  return { text: ("PROJECT FILE TREE (included " + includedFiles + " files):\n" + tree.join("\n") + "\n\nPROJECT SOURCE CONTENT:" + sections.join("")).slice(0, maxTextChars), includedFiles, skippedEntries: skipped.length, expandedBytes };
}

function calculateZipCrc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function extractDeveloperProjectZip(zipBuffer) {
  const maxEntries = 300, maxEntryBytes = 2 * 1024 * 1024, maxExpandedBytes = 20 * 1024 * 1024, maxTextChars = 90_000;
  const minEocd = Math.max(0, zipBuffer.length - 65_557);
  let eocd = -1;
  for (let offset = zipBuffer.length - 22; offset >= minEocd; offset -= 1) if (zipBuffer.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  if (eocd < 0 || eocd + 22 > zipBuffer.length) throw Object.assign(new Error("Invalid or unsupported ZIP archive."), { code: "CHAT_DEVELOPER_ZIP_INVALID" });
  const disk = zipBuffer.readUInt16LE(eocd + 4), centralDisk = zipBuffer.readUInt16LE(eocd + 6), diskEntries = zipBuffer.readUInt16LE(eocd + 8), entryCount = zipBuffer.readUInt16LE(eocd + 10), centralSize = zipBuffer.readUInt32LE(eocd + 12), centralOffset = zipBuffer.readUInt32LE(eocd + 16);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== entryCount || entryCount === 0 || entryCount > maxEntries || entryCount === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff || centralOffset + centralSize > eocd) throw Object.assign(new Error("ZIP archive is multi-disk, empty, ZIP64 or exceeds the 300-file limit."), { code: "CHAT_DEVELOPER_ZIP_UNSUPPORTED" });
  const sections = [], skipped = [], tree = [];
  let cursor = centralOffset, expandedBytes = 0, extractedChars = 0, includedFiles = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > zipBuffer.length || zipBuffer.readUInt32LE(cursor) !== 0x02014b50) throw Object.assign(new Error("ZIP directory is malformed."), { code: "CHAT_DEVELOPER_ZIP_INVALID" });
    const flags = zipBuffer.readUInt16LE(cursor + 8), method = zipBuffer.readUInt16LE(cursor + 10), compressedSize = zipBuffer.readUInt32LE(cursor + 20), uncompressedSize = zipBuffer.readUInt32LE(cursor + 24), nameLength = zipBuffer.readUInt16LE(cursor + 28), extraLength = zipBuffer.readUInt16LE(cursor + 30), commentLength = zipBuffer.readUInt16LE(cursor + 32), externalAttributes = zipBuffer.readUInt32LE(cursor + 38), localOffset = zipBuffer.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > zipBuffer.length || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) throw Object.assign(new Error("ZIP64 or malformed ZIP entries are not supported."), { code: "CHAT_DEVELOPER_ZIP_UNSUPPORTED" });
    const nameBytes = zipBuffer.subarray(cursor + 46, cursor + 46 + nameLength);
    const rawName = new TextDecoder("utf-8", { fatal: true }).decode(nameBytes).replace(/\\/g, "/");
    cursor = next;
    if (!rawName || rawName.startsWith("/") || /^[a-zA-Z]:/.test(rawName) || rawName.split("/").some((part) => part === ".." || part === ".")) throw Object.assign(new Error("ZIP contains an unsafe file path."), { code: "CHAT_DEVELOPER_ZIP_PATH_INVALID" });
    const parts = rawName.split("/").filter(Boolean), baseName = parts.at(-1) || "", lowerPath = rawName.toLowerCase();
    const unixMode = externalAttributes >>> 16;
    if ((unixMode & 0xf000) === 0xa000) throw Object.assign(new Error("ZIP symbolic links are not accepted."), { code: "CHAT_DEVELOPER_ZIP_SYMLINK" });
    if (rawName.endsWith("/") || (unixMode & 0xf000) === 0x4000) continue;
    const extension = baseName.startsWith(".") && !baseName.slice(1).includes(".") ? baseName.toLowerCase() : baseName.includes(".") ? baseName.slice(baseName.lastIndexOf(".")).toLowerCase() : "";
    const secretFile = /(^|\/)(\.env(?!\.example$|\.sample$|\.template$)[^/]*|id_rsa|id_ed25519|credentials?(\.json)?|secrets?[^/]*|.*\.(pem|key|p12|pfx|keystore|jks|cer|crt))$/i.test(rawName) || /(^|\/)(secrets?|credentials?)(\/|$)/i.test(rawName);
    const ignoredDirectory = parts.some((part) => DEVELOPER_SKIP_DIRS.has(part.toLowerCase()));
    const allowed = DEVELOPER_TEXT_EXTENSIONS.has(extension) || ["dockerfile", "makefile", "procfile", "gemfile", "rakefile", "license"].includes(baseName.toLowerCase());
    if (secretFile || ignoredDirectory || !allowed) { skipped.push(secretFile ? "[secret file excluded]" : ignoredDirectory ? "[generated/dependency directory excluded]" : "[non-text or unsupported file excluded]"); continue; }
    if (flags & 1) throw Object.assign(new Error("Encrypted ZIP entries are not supported."), { code: "CHAT_DEVELOPER_ZIP_ENCRYPTED" });
    if (![0, 8].includes(method) || uncompressedSize > maxEntryBytes || expandedBytes + uncompressedSize > maxExpandedBytes || (compressedSize === 0 && uncompressedSize > 0) || (compressedSize > 0 && uncompressedSize / compressedSize > 100)) throw Object.assign(new Error("ZIP compression or expanded size exceeds safe limits."), { code: "CHAT_DEVELOPER_ZIP_EXPANSION_LIMIT" });
    if (localOffset + 30 > zipBuffer.length || zipBuffer.readUInt32LE(localOffset) !== 0x04034b50) throw Object.assign(new Error("ZIP local file header is invalid."), { code: "CHAT_DEVELOPER_ZIP_INVALID" });
    const localFlags = zipBuffer.readUInt16LE(localOffset + 6), localMethod = zipBuffer.readUInt16LE(localOffset + 8), localNameLength = zipBuffer.readUInt16LE(localOffset + 26), localExtraLength = zipBuffer.readUInt16LE(localOffset + 28), localNameBytes = zipBuffer.subarray(localOffset + 30, localOffset + 30 + localNameLength), dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const localName = new TextDecoder("utf-8", { fatal: true }).decode(localNameBytes).replace(/\\/g, "/");
    if (localFlags !== flags || localMethod !== method || localName !== rawName) throw Object.assign(new Error("ZIP local and central directory headers do not match."), { code: "CHAT_DEVELOPER_ZIP_HEADER_MISMATCH" });
    if (dataOffset + compressedSize > centralOffset || dataOffset + compressedSize > zipBuffer.length) throw Object.assign(new Error("ZIP entry data is truncated or overlaps its directory."), { code: "CHAT_DEVELOPER_ZIP_INVALID" });
    const compressed = zipBuffer.subarray(dataOffset, dataOffset + compressedSize);
    const content = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: maxEntryBytes });
    if (content.length !== uncompressedSize) throw Object.assign(new Error("ZIP entry size validation failed."), { code: "CHAT_DEVELOPER_ZIP_ENTRY_INVALID" });
    const expectedCrc32 = zipBuffer.readUInt32LE(cursor - (46 + nameLength + extraLength + commentLength) + 16);
    if (calculateZipCrc32(content) !== expectedCrc32) throw Object.assign(new Error("ZIP entry checksum validation failed."), { code: "CHAT_DEVELOPER_ZIP_CHECKSUM_INVALID" });
    expandedBytes += content.length;
    let textContent;
    try { textContent = new TextDecoder("utf-8", { fatal: true }).decode(content); } catch { skipped.push("[binary or non-UTF-8 file excluded]"); continue; }
    if (textContent.includes("\u0000")) { skipped.push("[binary file excluded]"); continue; }
    includedFiles += 1;
    tree.push(rawName);
    const section = `\n\n===== ${rawName} =====\n${textContent.slice(0, Math.max(0, maxTextChars - extractedChars))}`;
    sections.push(section);
    extractedChars += section.length;
    if (extractedChars >= maxTextChars) break;
  }
  if (!includedFiles) throw Object.assign(new Error("ZIP contains no supported text/code files after excluding secrets and generated folders."), { code: "CHAT_DEVELOPER_ZIP_NO_SOURCE" });
  return { text: `PROJECT FILE TREE (included ${includedFiles} files):\n${tree.join("\n")}\n\nPROJECT SOURCE CONTENT:${sections.join("")}`.slice(0, maxTextChars), includedFiles, skippedEntries: entryCount - includedFiles, expandedBytes };
}
