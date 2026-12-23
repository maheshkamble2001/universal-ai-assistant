import { inflateRawSync } from "node:zlib";
import { SaxesParser } from "saxes";

export function extractEpubArchive(zipBuffer) {
  const maxEntries = 500, maxEntryBytes = 5 * 1024 * 1024, maxExpandedBytes = 40 * 1024 * 1024, maxTextChars = 100_000;
  const minEocd = Math.max(0, zipBuffer.length - 65_557); let eocd = -1;
  for (let offset = zipBuffer.length - 22; offset >= minEocd; offset -= 1) if (zipBuffer.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  if (eocd < 0 || eocd + 22 > zipBuffer.length) throw Object.assign(new Error("Invalid EPUB ZIP package."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
  const disk = zipBuffer.readUInt16LE(eocd + 4), centralDisk = zipBuffer.readUInt16LE(eocd + 6), diskEntries = zipBuffer.readUInt16LE(eocd + 8), entryCount = zipBuffer.readUInt16LE(eocd + 10), centralSize = zipBuffer.readUInt32LE(eocd + 12), centralOffset = zipBuffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== entryCount || !entryCount || entryCount > maxEntries || entryCount === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff || centralOffset + centralSize > eocd) throw Object.assign(new Error("EPUB is multi-disk, ZIP64, empty or exceeds the 500-entry limit."), { code: "CHAT_EPUB_PACKAGE_UNSUPPORTED" });
  const entries = new Map(); let cursor = centralOffset, expandedBytes = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > zipBuffer.length || zipBuffer.readUInt32LE(cursor) !== 0x02014b50) throw Object.assign(new Error("EPUB ZIP directory is malformed."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
    const flags = zipBuffer.readUInt16LE(cursor + 8), method = zipBuffer.readUInt16LE(cursor + 10), compressedSize = zipBuffer.readUInt32LE(cursor + 20), uncompressedSize = zipBuffer.readUInt32LE(cursor + 24), nameLength = zipBuffer.readUInt16LE(cursor + 28), extraLength = zipBuffer.readUInt16LE(cursor + 30), commentLength = zipBuffer.readUInt16LE(cursor + 32), localOffset = zipBuffer.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > zipBuffer.length || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) throw Object.assign(new Error("EPUB ZIP64 or malformed entries are not supported."), { code: "CHAT_EPUB_PACKAGE_UNSUPPORTED" });
    const name = new TextDecoder("utf-8", { fatal: true }).decode(zipBuffer.subarray(cursor + 46, cursor + 46 + nameLength)).replace(/\\/g, "/"); cursor = next;
    if (!name || name.startsWith("/") || /^[a-zA-Z]:/.test(name) || name.split("/").some((part) => part === ".." || part === ".")) throw Object.assign(new Error("EPUB contains an unsafe package path."), { code: "CHAT_EPUB_PATH_INVALID" });
    if (name.endsWith("/")) continue;
    const isContent = name === "mimetype" || name === "META-INF/container.xml" || /\.(?:opf|xhtml|html|htm|ncx)$/i.test(name);
    if (!isContent) continue;
    if (flags & 1 || ![0, 8].includes(method) || uncompressedSize > maxEntryBytes || expandedBytes + uncompressedSize > maxExpandedBytes || (compressedSize === 0 && uncompressedSize > 0) || (compressedSize > 0 && uncompressedSize / compressedSize > 100)) throw Object.assign(new Error("EPUB entry exceeds safe decompression limits or uses unsupported compression."), { code: "CHAT_EPUB_EXPANSION_LIMIT", statusCode: 413 });
    if (localOffset + 30 > zipBuffer.length || zipBuffer.readUInt32LE(localOffset) !== 0x04034b50) throw Object.assign(new Error("EPUB local ZIP header is invalid."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
    const localNameLength = zipBuffer.readUInt16LE(localOffset + 26), localExtraLength = zipBuffer.readUInt16LE(localOffset + 28), dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    if (dataOffset + compressedSize > zipBuffer.length) throw Object.assign(new Error("EPUB entry is truncated."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
    const compressed = zipBuffer.subarray(dataOffset, dataOffset + compressedSize), bytes = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: maxEntryBytes });
    if (bytes.length !== uncompressedSize) throw Object.assign(new Error("EPUB entry size validation failed."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
    expandedBytes += bytes.length; entries.set(name, bytes);
  }
  const readXml = (name) => {
    const bytes = entries.get(name);
    if (!bytes) throw Object.assign(new Error("EPUB is missing " + name + "."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
    const xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (/<!\s*ENTITY\b/i.test(xml)) throw Object.assign(new Error("EPUB XML entity declarations are not allowed."), { code: "CHAT_EPUB_XML_UNSAFE" });
    return xml;
  };
  if (entries.get("mimetype")?.toString("utf8").trim() !== "application/epub+zip") throw Object.assign(new Error("EPUB mimetype marker is missing or invalid."), { code: "CHAT_EPUB_MIMETYPE_INVALID" });
  const containerXml = readXml("META-INF/container.xml");
  let opfPath = "", xmlError = null;
  const containerParser = new SaxesParser({ xmlns: true });
  containerParser.on("doctype", () => {});
  containerParser.on("opentag", (tag) => { if (tag.local === "rootfile") opfPath = Object.values(tag.attributes || {}).find((item) => item.local === "full-path")?.value || opfPath; });
  containerParser.on("error", (error) => { xmlError = error; }); containerParser.write(containerXml).close();
  if (xmlError || !opfPath || opfPath.startsWith("/") || opfPath.includes("\\") || opfPath.split("/").some((part) => part === ".." || part === ".")) throw Object.assign(new Error("EPUB package document path is invalid."), { code: "CHAT_EPUB_PACKAGE_INVALID" });
  const opfXml = readXml(opfPath), manifest = new Map(), spine = []; let title = "", creator = "";
  const opfParser = new SaxesParser({ xmlns: true });
  opfParser.on("doctype", () => {});
  opfParser.on("opentag", (tag) => {
    const attrs = Object.values(tag.attributes || {}), attr = (key) => attrs.find((item) => item.local === key)?.value || "";
    if (tag.local === "item" && attr("id") && attr("href")) manifest.set(attr("id"), { href: attr("href"), mediaType: attr("media-type") });
    if (tag.local === "itemref" && attr("idref")) spine.push(attr("idref"));
  });
  let capture = ""; const metadata = [];
  opfParser.on("opentag", (tag) => { if (["title", "creator"].includes(tag.local)) capture = tag.local; });
  opfParser.on("text", (value) => { if (capture) metadata.push({ type: capture, value }); });
  opfParser.on("closetag", (tag) => { if (tag.local === capture) capture = ""; });
  opfParser.on("error", (error) => { xmlError = error; }); opfParser.write(opfXml).close();
  if (xmlError || !spine.length || spine.length > 200) throw Object.assign(new Error("EPUB package manifest or reading order is invalid."), { code: "CHAT_EPUB_SPINE_INVALID" });
  title = metadata.filter((item) => item.type === "title").map((item) => item.value).join(" ").trim().slice(0, 500);
  creator = metadata.filter((item) => item.type === "creator").map((item) => item.value).join(", ").trim().slice(0, 500);
  const opfDirectory = opfPath.split("/").slice(0, -1), resolveHref = (href) => {
    if (!href || href.startsWith("/") || href.includes("\\") || href.includes("?") || href.includes("#") || /^[a-z]+:/i.test(href)) return null;
    let decoded; try { decoded = decodeURIComponent(href); } catch { return null; }
    if (decoded.includes("/") && href.toLowerCase().includes("%2f")) return null;
    const parts = [...opfDirectory];
    for (const part of decoded.split("/")) { if (!part || part === ".") continue; if (part === "..") { if (!parts.length) return null; parts.pop(); } else parts.push(part); }
    return parts.join("/");
  };
  const sections = []; let extractedCharacters = 0, chapterCount = 0;
  for (const id of spine) {
    const item = manifest.get(id);
    if (!item || !["application/xhtml+xml", "text/html"].includes(item.mediaType)) continue;
    const path = resolveHref(item.href), bytes = path ? entries.get(path) : null;
    if (!bytes) continue;
    const xhtml = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (/<!\s*ENTITY\b/i.test(xhtml)) throw Object.assign(new Error("EPUB chapter contains unsafe XML entity declarations."), { code: "CHAT_EPUB_XML_UNSAFE" });
    let depth = 0, skipDepth = 0, current = "", chunks = [], parseError = null;
    const parser = new SaxesParser({ xmlns: true });
    parser.on("doctype", () => {});
    parser.on("opentag", (tag) => { depth += 1; if (["script", "style", "svg", "math"].includes(tag.local.toLowerCase())) skipDepth = depth; if (!skipDepth && ["p", "div", "section", "article", "h1", "h2", "h3", "h4", "li", "blockquote", "br"].includes(tag.local.toLowerCase())) chunks.push("\n"); });
    parser.on("text", (value) => { if (!skipDepth) chunks.push(value); });
    parser.on("closetag", () => { if (skipDepth === depth) skipDepth = 0; depth -= 1; });
    parser.on("error", (error) => { parseError = error; }); parser.write(xhtml).close();
    if (parseError) throw Object.assign(new Error("EPUB chapter XHTML is malformed."), { code: "CHAT_EPUB_CHAPTER_INVALID" });
    const chapterText = chunks.join("").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
    if (!chapterText) continue;
    chapterCount += 1; const section = "\n\n===== CHAPTER " + chapterCount + " (" + path + ") =====\n" + chapterText;
    sections.push(section); extractedCharacters += section.length;
    if (extractedCharacters > maxTextChars) throw Object.assign(new Error("EPUB extracted text exceeds the 100,000 character limit."), { code: "CHAT_EPUB_TEXT_TOO_LARGE", statusCode: 413 });
  }
  if (!chapterCount) throw Object.assign(new Error("No readable chapters were found in this EPUB."), { code: "CHAT_EPUB_NO_CHAPTERS" });
  const text = ["Title: " + (title || "Unknown"), creator ? "Author: " + creator : "", "Chapters: " + chapterCount, ...sections].filter(Boolean).join("\n");
  return { text: text.slice(0, maxTextChars), title, creator, chapterCount, expandedBytes, extractedCharacters: text.length };
}
