import { inflateRawSync } from "node:zlib";
import { SaxesParser } from "saxes";

export function extractOpenDocumentArchive(zipBuffer, expectedMimeType, format) {
  const maxEntries = 500, maxEntryBytes = 10 * 1024 * 1024, maxExpandedBytes = 30 * 1024 * 1024;
  const minEocd = Math.max(0, zipBuffer.length - 65_557);
  let eocd = -1;
  for (let offset = zipBuffer.length - 22; offset >= minEocd; offset -= 1) if (zipBuffer.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  if (eocd < 0 || eocd + 22 > zipBuffer.length) throw Object.assign(new Error("Invalid OpenDocument ZIP package."), { code: "CHAT_OPENDOCUMENT_PACKAGE_INVALID" });
  const disk = zipBuffer.readUInt16LE(eocd + 4), centralDisk = zipBuffer.readUInt16LE(eocd + 6);
  const diskEntries = zipBuffer.readUInt16LE(eocd + 8), entryCount = zipBuffer.readUInt16LE(eocd + 10);
  const centralSize = zipBuffer.readUInt32LE(eocd + 12), centralOffset = zipBuffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== entryCount || !entryCount || entryCount > maxEntries || entryCount === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff || centralOffset + centralSize > eocd) throw Object.assign(new Error("OpenDocument ZIP is multi-disk, ZIP64, empty or exceeds the 500-entry limit."), { code: "CHAT_OPENDOCUMENT_PACKAGE_UNSUPPORTED" });
  let cursor = centralOffset, expandedBytes = 0, declaredMimeType = "", contentXml = null;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > zipBuffer.length || zipBuffer.readUInt32LE(cursor) !== 0x02014b50) throw Object.assign(new Error("OpenDocument ZIP directory is malformed."), { code: "CHAT_OPENDOCUMENT_PACKAGE_INVALID" });
    const flags = zipBuffer.readUInt16LE(cursor + 8), method = zipBuffer.readUInt16LE(cursor + 10);
    const compressedSize = zipBuffer.readUInt32LE(cursor + 20), uncompressedSize = zipBuffer.readUInt32LE(cursor + 24);
    const nameLength = zipBuffer.readUInt16LE(cursor + 28), extraLength = zipBuffer.readUInt16LE(cursor + 30), commentLength = zipBuffer.readUInt16LE(cursor + 32);
    const localOffset = zipBuffer.readUInt32LE(cursor + 42), next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > zipBuffer.length || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) throw Object.assign(new Error("OpenDocument ZIP64 or malformed entries are not supported."), { code: "CHAT_OPENDOCUMENT_PACKAGE_UNSUPPORTED" });
    const name = new TextDecoder("utf-8", { fatal: true }).decode(zipBuffer.subarray(cursor + 46, cursor + 46 + nameLength)).replace(/\\/g, "/");
    cursor = next;
    if (!name || name.startsWith("/") || /^[a-zA-Z]:/.test(name) || name.split("/").some((part) => part === ".." || part === ".")) throw Object.assign(new Error("OpenDocument contains an unsafe package path."), { code: "CHAT_OPENDOCUMENT_PATH_INVALID" });
    if (name !== "mimetype" && name !== "content.xml") continue;
    if (flags & 1 || ![0, 8].includes(method) || uncompressedSize > maxEntryBytes || expandedBytes + uncompressedSize > maxExpandedBytes || (compressedSize === 0 && uncompressedSize > 0) || (compressedSize > 0 && uncompressedSize / compressedSize > 100)) throw Object.assign(new Error("OpenDocument entry exceeds safe decompression limits or uses unsupported compression."), { code: "CHAT_OPENDOCUMENT_EXPANSION_LIMIT", statusCode: 413 });
    if (localOffset + 30 > zipBuffer.length || zipBuffer.readUInt32LE(localOffset) !== 0x04034b50) throw Object.assign(new Error("OpenDocument local ZIP header is invalid."), { code: "CHAT_OPENDOCUMENT_PACKAGE_INVALID" });
    const localNameLength = zipBuffer.readUInt16LE(localOffset + 26), localExtraLength = zipBuffer.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    if (dataOffset + compressedSize > zipBuffer.length) throw Object.assign(new Error("OpenDocument entry is truncated."), { code: "CHAT_OPENDOCUMENT_PACKAGE_INVALID" });
    const compressed = zipBuffer.subarray(dataOffset, dataOffset + compressedSize);
    const bytes = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: maxEntryBytes });
    if (bytes.length !== uncompressedSize) throw Object.assign(new Error("OpenDocument entry size validation failed."), { code: "CHAT_OPENDOCUMENT_PACKAGE_INVALID" });
    expandedBytes += bytes.length;
    if (name === "mimetype") declaredMimeType = bytes.toString("utf8").trim();
    else contentXml = bytes;
  }
  if (declaredMimeType !== expectedMimeType || !contentXml) throw Object.assign(new Error("File is not a valid OpenDocument text or spreadsheet package."), { code: "CHAT_OPENDOCUMENT_MIMETYPE_INVALID" });
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(contentXml);
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw Object.assign(new Error("OpenDocument XML external declarations are not allowed."), { code: "CHAT_OPENDOCUMENT_XML_UNSAFE" });
  let parseError = null, extractedText = "", paragraph = "", cell = "", row = [], rowCount = 0, columnCount = 0, sheetCount = 0;
  let inParagraph = false, inCell = false, inRow = false;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => { throw Object.assign(new Error("OpenDocument XML DOCTYPE declarations are not allowed."), { code: "CHAT_OPENDOCUMENT_XML_UNSAFE" }); });
  parser.on("opentag", (tag) => {
    if (format === "odt" && (tag.local === "p" || tag.local === "h")) { inParagraph = true; paragraph = ""; }
    if (format === "ods" && tag.local === "table") sheetCount += 1;
    if (format === "ods" && tag.local === "table-row") { inRow = true; row = []; }
    if (format === "ods" && (tag.local === "table-cell" || tag.local === "covered-table-cell")) { inCell = true; cell = ""; }
  });
  parser.on("text", (value) => {
    if (format === "odt" && inParagraph) paragraph += value;
    if (format === "ods" && inCell) cell += value;
  });
  parser.on("closetag", (tag) => {
    if (format === "odt" && (tag.local === "p" || tag.local === "h") && inParagraph) {
      if (paragraph.trim()) extractedText += paragraph.trim() + "\n";
      inParagraph = false; paragraph = "";
    }
    if (format === "ods" && (tag.local === "table-cell" || tag.local === "covered-table-cell") && inCell) {
      row.push(cell.replace(/\s+/g, " ").trim()); inCell = false; cell = "";
    }
    if (format === "ods" && tag.local === "table-row" && inRow) {
      if (row.some((value) => value.length)) { columnCount = Math.max(columnCount, row.length); extractedText += row.join("\t") + "\n"; rowCount += 1; }
      inRow = false; row = [];
    }
  });
  parser.on("error", (error) => { parseError = error; });
  parser.write(xml).close();
  if (parseError) throw Object.assign(new Error("OpenDocument content XML is malformed."), { code: "CHAT_OPENDOCUMENT_XML_INVALID" });
  extractedText = extractedText.trim();
  if (!extractedText) throw Object.assign(new Error("No readable text was found in this OpenDocument file."), { code: "CHAT_OPENDOCUMENT_EMPTY" });
  if (extractedText.length > 100_000) throw Object.assign(new Error("OpenDocument extracted text exceeds the 100,000 character limit."), { code: "CHAT_OPENDOCUMENT_TEXT_TOO_LARGE", statusCode: 413 });
  return { text: extractedText, rowCount, columnCount, sheetCount, expandedBytes };
}
