import { AI_UTILITY_SCOPES } from "../../ai-utilities/domain/utilityCatalog.js";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import csvParser from "csv-parser";
import { Readable } from "node:stream";
import { inflateRawSync, gunzipSync } from "node:zlib";
import { SaxesParser } from "saxes";
import MsgReader from "@kenjiuno/msgreader";
import PSTExtractor from "pst-extractor";
import fs from "node:fs/promises";
import path from "node:path";
import { mimeFor } from "../../storage/infrastructure/createServerStorageService.js";
import { parseStorageFileReference } from "../../storage/application/storageFileReference.js";
import { persistGeneratedChatFiles } from "../application/persistGeneratedChatFiles.js";

function extractOpenDocumentArchive(zipBuffer, expectedMimeType, format) {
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

function inspectStructuredJson(value) {
  const forbidden = new Set(["__proto__", "prototype", "constructor"]), stack = [{ value, depth: 1 }];
  let nodeCount = 0, objectCount = 0, arrayCount = 0, propertyCount = 0, maxDepth = 0;
  while (stack.length) {
    const current = stack.pop(); nodeCount += 1; maxDepth = Math.max(maxDepth, current.depth);
    if (nodeCount > 20_000) throw Object.assign(new Error("Structured data exceeds the 20,000 node limit."), { code: "CHAT_STRUCTURED_DATA_NODES_TOO_MANY", statusCode: 413 });
    if (current.depth > 30) throw Object.assign(new Error("Structured data nesting exceeds the 30-level limit."), { code: "CHAT_STRUCTURED_DATA_DEPTH_TOO_DEEP", statusCode: 413 });
    if (Array.isArray(current.value)) { arrayCount += 1; for (const child of current.value) stack.push({ value: child, depth: current.depth + 1 }); }
    else if (current.value && typeof current.value === "object") {
      objectCount += 1;
      for (const [key, child] of Object.entries(current.value)) {
        if (forbidden.has(key)) throw Object.assign(new Error("Structured data contains a prohibited property name."), { code: "CHAT_STRUCTURED_DATA_UNSAFE_KEY" });
        propertyCount += 1; stack.push({ value: child, depth: current.depth + 1 });
      }
    }
  }
  return { nodeCount, objectCount, arrayCount, propertyCount, maxDepth };
}
function inspectStructuredXml(xml) {
  let nodeCount = 0, attributeCount = 0, textCharacters = 0, depth = 0, maxDepth = 0, parseError = null;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => { throw Object.assign(new Error("XML DOCTYPE declarations are not supported."), { code: "CHAT_STRUCTURED_XML_DOCTYPE_FORBIDDEN" }); });
  parser.on("opentag", (tag) => {
    depth += 1; maxDepth = Math.max(maxDepth, depth); nodeCount += 1; attributeCount += Object.keys(tag.attributes || {}).length;
    if (nodeCount > 20_000) throw Object.assign(new Error("XML exceeds the 20,000 element limit."), { code: "CHAT_STRUCTURED_DATA_NODES_TOO_MANY", statusCode: 413 });
    if (depth > 30) throw Object.assign(new Error("XML nesting exceeds the 30-level limit."), { code: "CHAT_STRUCTURED_DATA_DEPTH_TOO_DEEP", statusCode: 413 });
  });
  parser.on("closetag", () => { depth -= 1; });
  parser.on("text", (value) => { textCharacters += value.length; });
  parser.on("error", (error) => { parseError = error; });
  parser.write(xml).close();
  if (parseError || depth !== 0 || nodeCount === 0) throw Object.assign(new Error("XML is malformed or contains unsupported entities."), { code: "CHAT_STRUCTURED_XML_INVALID" });
  if (textCharacters > 100_000) throw Object.assign(new Error("XML text exceeds the 100,000 character limit."), { code: "CHAT_STRUCTURED_DATA_TEXT_TOO_LARGE", statusCode: 413 });
  return { nodeCount, attributeCount, textCharacters, maxDepth };
}
function readPresentationXmlText(xml) {
  let capture = false, current = "", paragraphs = [], parseError = null;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => { throw Object.assign(new Error("Presentation XML DOCTYPE declarations are not allowed."), { code: "CHAT_PRESENTATION_XML_UNSAFE" }); });
  parser.on("opentag", (tag) => { if (tag.local === "t") { capture = true; current = ""; } });
  parser.on("text", (value) => { if (capture) current += value; });
  parser.on("closetag", (tag) => { if (tag.local === "t" && capture) { if (current.trim()) paragraphs.push(current.trim()); capture = false; current = ""; } });
  parser.on("error", (error) => { parseError = error; });
  parser.write(xml).close();
  if (parseError) throw Object.assign(new Error("Presentation contains malformed XML."), { code: "CHAT_PRESENTATION_XML_INVALID" });
  return paragraphs;
}
function readPresentationSlideImageReferences(xml) {
  const relationships = new Map(), altTexts = [], imageRefs = [];
  let parseError = null;
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => { throw Object.assign(new Error("Presentation relationship XML DOCTYPE declarations are not allowed."), { code: "CHAT_PRESENTATION_XML_UNSAFE" }); });
  parser.on("opentag", (tag) => {
    const attrs = Object.values(tag.attributes || {});
    const attr = (local) => attrs.find((item) => item.local === local)?.value || "";
    if (tag.local === "Relationship") {
      const id = attr("Id"), target = attr("Target"), mode = attr("TargetMode");
      if (id) relationships.set(id, { target, external: String(mode).toLowerCase() === "external" });
    }
    if (tag.local === "cNvPr") altTexts.push(String(attr("descr") || attr("title") || "").replace(/[\r\n]+/g, " ").slice(0, 300));
    if (tag.local === "blip") {
      const embed = attrs.find((item) => item.local === "embed")?.value;
      if (embed) imageRefs.push({ relationshipId: embed, altText: altTexts[altTexts.length - 1] || "" });
    }
  });
  parser.on("error", (error) => { parseError = error; });
  parser.write(xml).close();
  if (parseError) throw Object.assign(new Error("Presentation slide relationships are malformed."), { code: "CHAT_PRESENTATION_XML_INVALID" });
  return { relationships, imageRefs };
}
function resolvePresentationMediaTarget(target) {
  if (typeof target !== "string" || !target || target.startsWith("/") || target.includes("\\") || /^[a-z]+:/i.test(target) || target.includes("?") || target.includes("#")) return null;
  const parts = ["ppt", "slides"];
  for (const segment of target.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") { if (parts.length <= 1) return null; parts.pop(); }
    else parts.push(segment);
  }
  const resolved = parts.join("/");
  return /^ppt\/media\/[^/]+$/i.test(resolved) ? resolved : null;
}
function extractPresentationPptx(zipBuffer) {
  const maxEntries = 500, maxEntryBytes = 5 * 1024 * 1024, maxExpandedBytes = 40 * 1024 * 1024, maxImages = 10, maxImageBytes = 15 * 1024 * 1024;
  const minEocd = Math.max(0, zipBuffer.length - 65_557); let eocd = -1;
  for (let offset = zipBuffer.length - 22; offset >= minEocd; offset -= 1) if (zipBuffer.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  if (eocd < 0 || eocd + 22 > zipBuffer.length) throw Object.assign(new Error("Invalid PPTX ZIP package."), { code: "CHAT_PRESENTATION_PACKAGE_INVALID" });
  const disk = zipBuffer.readUInt16LE(eocd + 4), centralDisk = zipBuffer.readUInt16LE(eocd + 6), diskEntries = zipBuffer.readUInt16LE(eocd + 8), entryCount = zipBuffer.readUInt16LE(eocd + 10), centralSize = zipBuffer.readUInt32LE(eocd + 12), centralOffset = zipBuffer.readUInt32LE(eocd + 16);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== entryCount || entryCount === 0 || entryCount > maxEntries || entryCount === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff || centralOffset + centralSize > eocd) throw Object.assign(new Error("PPTX is empty, multi-disk, ZIP64 or exceeds the 500-entry safety limit."), { code: "CHAT_PRESENTATION_PACKAGE_UNSUPPORTED" });
  const slides = [], notes = [], slideRelationshipFiles = new Map(), mediaEntries = new Map(), images = []; let cursor = centralOffset, expandedBytes = 0, mediaCount = 0, extractedImageBytes = 0, skippedImageCount = 0, hasPresentationXml = false;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > zipBuffer.length || zipBuffer.readUInt32LE(cursor) !== 0x02014b50) throw Object.assign(new Error("PPTX package directory is malformed."), { code: "CHAT_PRESENTATION_PACKAGE_INVALID" });
    const flags = zipBuffer.readUInt16LE(cursor + 8), method = zipBuffer.readUInt16LE(cursor + 10), compressedSize = zipBuffer.readUInt32LE(cursor + 20), uncompressedSize = zipBuffer.readUInt32LE(cursor + 24), nameLength = zipBuffer.readUInt16LE(cursor + 28), extraLength = zipBuffer.readUInt16LE(cursor + 30), commentLength = zipBuffer.readUInt16LE(cursor + 32), localOffset = zipBuffer.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > zipBuffer.length || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) throw Object.assign(new Error("PPTX ZIP64 or malformed entries are not supported."), { code: "CHAT_PRESENTATION_PACKAGE_UNSUPPORTED" });
    const rawName = new TextDecoder("utf-8", { fatal: true }).decode(zipBuffer.subarray(cursor + 46, cursor + 46 + nameLength)).replace(/\\/g, "/"); cursor = next;
    if (!rawName || rawName.startsWith("/") || /^[a-zA-Z]:/.test(rawName) || rawName.split("/").some((part) => part === ".." || part === ".")) throw Object.assign(new Error("PPTX contains an unsafe package path."), { code: "CHAT_PRESENTATION_PACKAGE_PATH_INVALID" });
    if (rawName === "ppt/presentation.xml") hasPresentationXml = true;
    const mediaMatch = rawName.match(/^ppt\/media\/([^/]+)$/i);
    const slideMatch = rawName.match(/^ppt\/slides\/slide(\d+)\.xml$/), notesMatch = rawName.match(/^ppt\/notesSlides\/notesSlide(\d+)\.xml$/), relsMatch = rawName.match(/^ppt\/slides\/_rels\/slide(\d+)\.xml\.rels$/);
    if (mediaMatch) mediaCount += 1;
    if (!slideMatch && !notesMatch && !mediaMatch && !relsMatch) continue;
    if (flags & 1 || ![0, 8].includes(method) || uncompressedSize > maxEntryBytes || expandedBytes + uncompressedSize > maxExpandedBytes || (compressedSize === 0 && uncompressedSize > 0) || (compressedSize > 0 && uncompressedSize / compressedSize > 100)) throw Object.assign(new Error("PPTX entry exceeds safe decompression limits or uses unsupported compression."), { code: "CHAT_PRESENTATION_EXPANSION_LIMIT", statusCode: 413 });
    if (localOffset + 30 > zipBuffer.length || zipBuffer.readUInt32LE(localOffset) !== 0x04034b50) throw Object.assign(new Error("PPTX local ZIP header is invalid."), { code: "CHAT_PRESENTATION_PACKAGE_INVALID" });
    const localNameLength = zipBuffer.readUInt16LE(localOffset + 26), localExtraLength = zipBuffer.readUInt16LE(localOffset + 28), dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    if (dataOffset + compressedSize > zipBuffer.length) throw Object.assign(new Error("PPTX entry is truncated."), { code: "CHAT_PRESENTATION_PACKAGE_INVALID" });
    const compressed = zipBuffer.subarray(dataOffset, dataOffset + compressedSize), bytes = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed, { maxOutputLength: maxEntryBytes });
    if (bytes.length !== uncompressedSize) throw Object.assign(new Error("PPTX entry size validation failed."), { code: "CHAT_PRESENTATION_PACKAGE_INVALID" });
    expandedBytes += bytes.length;
    if (mediaMatch) { mediaEntries.set(rawName, bytes); continue; }
    const xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw Object.assign(new Error("PPTX XML external declarations are not allowed."), { code: "CHAT_PRESENTATION_XML_UNSAFE" });
    if (relsMatch) slideRelationshipFiles.set(Number(relsMatch[1]), xml);
    else (slideMatch ? slides : notes).push({ number: Number((slideMatch || notesMatch)[1]), xml });
  }
  if (!hasPresentationXml || slides.length === 0 || slides.length > 100) throw Object.assign(new Error("PPTX package has no valid presentation or has more than 100 slides."), { code: "CHAT_PRESENTATION_SLIDE_COUNT_INVALID" });
  slides.sort((a,b)=>a.number-b.number); notes.sort((a,b)=>a.number-b.number);
  if (new Set(slides.map((item)=>item.number)).size !== slides.length) throw Object.assign(new Error("PPTX contains duplicate slide entries."), { code: "CHAT_PRESENTATION_PACKAGE_INVALID" });
  for (const slide of slides) {
    const slideRefs = readPresentationSlideImageReferences(slide.xml);
    const relsXml = slideRelationshipFiles.get(slide.number);
    if (!relsXml) continue;
    const rels = readPresentationSlideImageReferences(relsXml).relationships;
    for (const imageRef of slideRefs.imageRefs) {
      const relationship = rels.get(imageRef.relationshipId);
      if (!relationship || relationship.external) { skippedImageCount += 1; continue; }
      const mediaPath = resolvePresentationMediaTarget(relationship.target);
      const mediaBytes = mediaPath ? mediaEntries.get(mediaPath) : null;
      if (!mediaBytes) { skippedImageCount += 1; continue; }
      const mimeType = mediaBytes.subarray(0, 3).equals(Buffer.from([0xff,0xd8,0xff])) ? "image/jpeg"
        : mediaBytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) ? "image/png"
        : ["GIF87a","GIF89a"].includes(mediaBytes.subarray(0, 6).toString("ascii")) ? "image/gif"
        : mediaBytes.subarray(0,4).toString("ascii") === "RIFF" && mediaBytes.subarray(8,12).toString("ascii") === "WEBP" ? "image/webp" : null;
      if (!mimeType || images.length >= maxImages || mediaBytes.length > 5 * 1024 * 1024 || extractedImageBytes + mediaBytes.length > maxImageBytes) { skippedImageCount += 1; continue; }
      const extension = mimeType === "image/jpeg" ? "jpg" : mimeType.slice(6);
      images.push({ mimeType, data: mediaBytes.toString("base64"), fileName: `slide-${slide.number}-image-${images.length+1}.${extension}`, sizeBytes: mediaBytes.length, slideNumber: slide.number, altText: imageRef.altText });
      extractedImageBytes += mediaBytes.length;
    }
  }
  const sections = []; let extractedCharacters = 0;
  for (const slide of slides) { const values = readPresentationXmlText(slide.xml), section = `\n\n===== SLIDE ${slide.number} =====\n${values.join(" | ")}`; extractedCharacters += section.length; sections.push(section); }
  for (const note of notes) { const values = readPresentationXmlText(note.xml).filter((value)=>!/^\d+$/.test(value)); if (values.length) { const section = `\n\n===== SPEAKER NOTES ${note.number} =====\n${values.join(" | ")}`; extractedCharacters += section.length; sections.push(section); } }
  if (!extractedCharacters && images.length === 0) throw Object.assign(new Error("No readable slide text, speaker notes or supported images were found in this presentation."), { code: "CHAT_PRESENTATION_NO_TEXT" });
  if (extractedCharacters > 100_000) throw Object.assign(new Error("Presentation text exceeds the 100,000 character limit."), { code: "CHAT_PRESENTATION_TEXT_TOO_LARGE", statusCode: 413 });
  return { text: sections.join("").slice(0,100_000), slideCount: slides.length, notesCount: notes.length, mediaCount, images, extractedImageBytes, skippedImageCount, expandedBytes, extractedCharacters };
}
function extractEpubArchive(zipBuffer) {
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

function extractMhtmlArchive(fileBuffer) {
  const maxParts = 100, maxPartBytes = 10 * 1024 * 1024, maxExpandedBytes = 20 * 1024 * 1024;
  const raw = fileBuffer.toString("latin1"), headerEnd = raw.search(/\r?\n\r?\n/);
  if (headerEnd < 0) throw Object.assign(new Error("MHTML message headers are missing."), { code: "CHAT_MHTML_INVALID" });
  const headerText = raw.slice(0, headerEnd).replace(/\r\n[ \t]+/g, " ").replace(/\n[ \t]+/g, " ");
  const contentType = headerText.match(/^content-type:\s*([^\r\n]+)/im)?.[1] || "";
  const boundary = contentType.match(/boundary\s*=\s*(?:"([^"]+)"|([^;\s]+))/i);
  if (!/multipart\/(?:related|mixed)/i.test(contentType) || !boundary) throw Object.assign(new Error("MHTML must be a multipart web archive with a valid boundary."), { code: "CHAT_MHTML_MULTIPART_REQUIRED" });
  const boundaryValue = boundary[1] || boundary[2];
  if (!boundaryValue || boundaryValue.length > 200 || /[\r\n]/.test(boundaryValue)) throw Object.assign(new Error("MHTML boundary is invalid."), { code: "CHAT_MHTML_INVALID" });
  const marker = "--" + boundaryValue, parts = raw.slice(headerEnd).split(marker), parsed = [];
  let expandedBytes = 0, partCount = 0;
  const decodeQuotedPrintable = (value) => {
    const normalized = value.replace(/=\r?\n/g, "");
    const bytes = [];
    for (let index = 0; index < normalized.length; index += 1) {
      if (normalized[index] === "=" && /^[0-9a-f]{2}$/i.test(normalized.slice(index + 1, index + 3))) { bytes.push(Number.parseInt(normalized.slice(index + 1, index + 3), 16)); index += 2; }
      else { const code = normalized.charCodeAt(index); if (code > 255) throw Object.assign(new Error("MHTML quoted-printable body is malformed."), { code: "CHAT_MHTML_ENCODING_INVALID" }); bytes.push(code); }
    }
    return Buffer.from(bytes);
  };
  for (const part of parts.slice(1)) {
    if (part.startsWith("--")) break;
    partCount += 1;
    if (partCount > maxParts) throw Object.assign(new Error("MHTML contains more than 100 MIME parts."), { code: "CHAT_MHTML_PARTS_TOO_MANY", statusCode: 413 });
    const cleanPart = part.replace(/^\r?\n/, ""), splitAt = cleanPart.search(/\r?\n\r?\n/);
    if (splitAt < 0) continue;
    const headers = cleanPart.slice(0, splitAt).replace(/\r\n[ \t]+/g, " ").replace(/\n[ \t]+/g, " "), body = cleanPart.slice(splitAt).replace(/^\r?\n\r?\n/, "").replace(/\r?\n$/, "");
    const typeHeader = headers.match(/^content-type:\s*([^\r\n]+)/im)?.[1] || "text/plain";
    const transfer = (headers.match(/^content-transfer-encoding:\s*([^\r\n]+)/im)?.[1] || "8bit").trim().toLowerCase();
    const type = typeHeader.split(";")[0].trim().toLowerCase(), charset = typeHeader.match(/charset\s*=\s*(?:"([^"]+)"|([^;\s]+))/i)?.[1] || typeHeader.match(/charset\s*=\s*([^;\s]+)/i)?.[1] || "utf-8";
    const contentId = (headers.match(/^content-id:\s*<?([^>\r\n]+)>?/im)?.[1] || "").trim();
    if (type !== "text/html" && type !== "application/xhtml+xml") continue;
    let bytes;
    if (transfer === "base64") {
      const encoded = body.replace(/\s+/g, "");
      if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Object.assign(new Error("MHTML base64 part is invalid."), { code: "CHAT_MHTML_ENCODING_INVALID" });
      bytes = Buffer.from(encoded, "base64");
      if (bytes.toString("base64") !== encoded) throw Object.assign(new Error("MHTML base64 part is malformed."), { code: "CHAT_MHTML_ENCODING_INVALID" });
    } else if (transfer === "quoted-printable") bytes = decodeQuotedPrintable(body);
    else if (["7bit", "8bit", "binary"].includes(transfer)) bytes = Buffer.from(body, "latin1");
    else throw Object.assign(new Error("MHTML uses an unsupported transfer encoding."), { code: "CHAT_MHTML_ENCODING_UNSUPPORTED" });
    if (bytes.length > maxPartBytes || expandedBytes + bytes.length > maxExpandedBytes) throw Object.assign(new Error("MHTML expanded content exceeds the safe size limit."), { code: "CHAT_MHTML_EXPANSION_LIMIT", statusCode: 413 });
    expandedBytes += bytes.length;
    parsed.push({ bytes, charset, contentId });
  }
  if (!parsed.length) throw Object.assign(new Error("MHTML archive contains no HTML page."), { code: "CHAT_MHTML_NO_HTML" });
  const rootId = contentType.match(/start\s*=\s*(?:"<([^>]+)>"|<([^>]+)>)/i);
  const rootContentId = rootId?.[1] || rootId?.[2] || "";
  const selected = rootContentId ? parsed.find((item) => item.contentId === rootContentId) || parsed[0] : parsed[0];
  let html;
  try { html = new TextDecoder(selected.charset, { fatal: true }).decode(selected.bytes); }
  catch { throw Object.assign(new Error("MHTML HTML page uses an unsupported or invalid character encoding."), { code: "CHAT_MHTML_ENCODING_INVALID" }); }
  if (/<!\s*ENTITY\b/i.test(html)) throw Object.assign(new Error("MHTML HTML page contains prohibited entity declarations."), { code: "CHAT_MHTML_HTML_UNSAFE" });
  const decodeEntities = (value) => value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token) => {
    const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    if (token[0] !== "#") return named[token.toLowerCase()] ?? entity;
    const number = token[1]?.toLowerCase() === "x" ? Number.parseInt(token.slice(2), 16) : Number.parseInt(token.slice(1), 10);
    return Number.isFinite(number) && number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff) ? String.fromCodePoint(number) : " ";
  });
  const title = decodeEntities((html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 500);
  const visible = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ");
  const text = decodeEntities(visible).replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const extracted = [title ? "Title: " + title : "", "MHTML HTML parts: " + parsed.length, text].filter(Boolean).join("\n");
  if (!text) throw Object.assign(new Error("No readable page text was found in this MHTML archive."), { code: "CHAT_MHTML_EMPTY" });
  if (extracted.length > 100_000) throw Object.assign(new Error("MHTML extracted text exceeds the 100,000 character limit."), { code: "CHAT_MHTML_TEXT_TOO_LARGE", statusCode: 413 });
  return { text: extracted, title, htmlPartCount: parsed.length, expandedBytes, extractedCharacters: extracted.length };
}

function extractEmlMessage(fileBuffer) {
  const MAX_PARTS = 100, MAX_DEPTH = 8, MAX_EXPANDED_BYTES = 20 * 1024 * 1024, MAX_PART_BYTES = 10 * 1024 * 1024;
  const decodeHeaderWords = (value) => String(value || "").replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_match, charset, encoding, payload) => {
    try {
      const bytes = encoding.toLowerCase() === "b" ? Buffer.from(payload, "base64") : Buffer.from(payload.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16))), "latin1");
      return new TextDecoder(charset, { fatal: false }).decode(bytes);
    } catch { return "[encoded header]"; }
  });
  const parseHeaders = (text) => {
    const unfolded = text.replace(/\r\n[ \t]+/g, " ").replace(/\n[ \t]+/g, " ");
    const result = {};
    for (const line of unfolded.split(/\r?\n/)) {
      const colon = line.indexOf(":");
      if (colon <= 0) continue;
      const name = line.slice(0, colon).trim().toLowerCase();
      if (!/^[a-z0-9-]{1,80}$/.test(name)) continue;
      result[name] = (result[name] ? result[name] + ", " : "") + line.slice(colon + 1).trim().slice(0, 4000);
    }
    return result;
  };
  const parseParameter = (value, name) => {
    const match = String(value || "").match(new RegExp("(?:^|;)\\s*" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^;\\s]+))", "i"));
    return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
  };
  let partCount = 0, expandedBytes = 0;
  const decodeTransfer = (body, encoding) => {
    const normalized = String(encoding || "7bit").trim().toLowerCase();
    if (normalized === "base64") {
      const encoded = body.replace(/\s+/g, "");
      if (!encoded) return Buffer.alloc(0);
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Object.assign(new Error("Email contains an invalid Base64 MIME part."), { code: "CHAT_EML_ENCODING_INVALID" });
      const bytes = Buffer.from(encoded, "base64");
      if (bytes.toString("base64") !== encoded) throw Object.assign(new Error("Email contains malformed Base64 content."), { code: "CHAT_EML_ENCODING_INVALID" });
      return bytes;
    }
    if (normalized === "quoted-printable") {
      const source = body.replace(/=\r?\n/g, ""), bytes = [];
      for (let i = 0; i < source.length; i += 1) {
        if (source[i] === "=") {
          if (!/^[0-9a-f]{2}$/i.test(source.slice(i + 1, i + 3))) throw Object.assign(new Error("Email contains invalid quoted-printable content."), { code: "CHAT_EML_ENCODING_INVALID" });
          bytes.push(parseInt(source.slice(i + 1, i + 3), 16)); i += 2;
        } else bytes.push(source.charCodeAt(i) & 255);
      }
      return Buffer.from(bytes);
    }
    if (["7bit", "8bit", "binary"].includes(normalized)) return Buffer.from(body, "latin1");
    throw Object.assign(new Error("Email uses an unsupported MIME transfer encoding."), { code: "CHAT_EML_ENCODING_UNSUPPORTED" });
  };
  const decodeText = (bytes, contentType) => {
    const charset = parseParameter(contentType, "charset") || "utf-8";
    try { return new TextDecoder(charset, { fatal: false }).decode(bytes); }
    catch { return new TextDecoder("utf-8", { fatal: false }).decode(bytes); }
  };
  const stripHtml = (html) => html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const parseEntity = (source, depth = 0) => {
    if (depth > MAX_DEPTH) throw Object.assign(new Error("Email MIME nesting exceeds the safe depth limit."), { code: "CHAT_EML_DEPTH_LIMIT", statusCode: 413 });
    const split = source.search(/\r?\n\r?\n/), headerText = split < 0 ? "" : source.slice(0, split), body = split < 0 ? source : source.slice(split).replace(/^\r?\n\r?\n/, "");
    const headers = parseHeaders(headerText), contentType = headers["content-type"] || "text/plain", mediaType = contentType.split(";")[0].trim().toLowerCase(), disposition = headers["content-disposition"] || "", transfer = headers["content-transfer-encoding"] || "7bit";
    const fileName = decodeHeaderWords(parseParameter(disposition, "filename") || parseParameter(contentType, "name")).replace(/[\r\n]/g, "").slice(0, 180);
    if (/attachment/i.test(disposition) || fileName) {
      partCount += 1;
      if (partCount > MAX_PARTS) throw Object.assign(new Error("Email contains more than 100 MIME parts."), { code: "CHAT_EML_PARTS_TOO_MANY", statusCode: 413 });
      const attachmentBytes = decodeTransfer(body, transfer);
      if (attachmentBytes.length > MAX_PART_BYTES || expandedBytes + attachmentBytes.length > MAX_EXPANDED_BYTES) throw Object.assign(new Error("Email attachment expansion exceeds the safe size limit."), { code: "CHAT_EML_EXPANSION_LIMIT", statusCode: 413 });
      expandedBytes += attachmentBytes.length;
      return { plain: [], html: [], attachments: [{ fileName: fileName || "unnamed attachment", mimeType: mediaType, encodedBytes: Buffer.byteLength(body, "latin1"), bytes: attachmentBytes }] };
    }
    if (mediaType.startsWith("multipart/")) {
      const boundary = parseParameter(contentType, "boundary");
      if (!boundary || boundary.length > 200 || /[\r\n]/.test(boundary)) throw Object.assign(new Error("Email multipart boundary is missing or invalid."), { code: "CHAT_EML_BOUNDARY_INVALID" });
      const marker = "--" + boundary, parts = body.split(marker), result = { plain: [], html: [], attachments: [] };
      for (const part of parts.slice(1)) {
        if (part.startsWith("--")) break;
        partCount += 1;
        if (partCount > MAX_PARTS) throw Object.assign(new Error("Email contains more than 100 MIME parts."), { code: "CHAT_EML_PARTS_TOO_MANY", statusCode: 413 });
        const clean = part.replace(/^\r?\n/, "").replace(/\r?\n$/, "");
        if (!clean.trim()) continue;
        const nested = parseEntity(clean, depth + 1);
        result.plain.push(...nested.plain); result.html.push(...nested.html); result.attachments.push(...nested.attachments);
      }
      return result;
    }
    partCount += 1;
    if (partCount > MAX_PARTS) throw Object.assign(new Error("Email contains more than 100 MIME parts."), { code: "CHAT_EML_PARTS_TOO_MANY", statusCode: 413 });
    const bytes = decodeTransfer(body, transfer);
    if (bytes.length > MAX_PART_BYTES || expandedBytes + bytes.length > MAX_EXPANDED_BYTES) throw Object.assign(new Error("Email decoded content exceeds the safe size limit."), { code: "CHAT_EML_EXPANSION_LIMIT", statusCode: 413 });
    expandedBytes += bytes.length;
    if (mediaType === "text/plain") return { plain: [decodeText(bytes, contentType)], html: [], attachments: [] };
    if (mediaType === "text/html" || mediaType === "application/xhtml+xml") return { plain: [], html: [stripHtml(decodeText(bytes, contentType))], attachments: [] };
    return { plain: [], html: [], attachments: [] };
  };
  const raw = fileBuffer.toString("latin1"), split = raw.search(/\r?\n\r?\n/);
  if (split < 0 || !/^from\s*:/im.test(raw.slice(0, split)) && !/^subject\s*:/im.test(raw.slice(0, split))) throw Object.assign(new Error("The file does not contain valid RFC 5322 email headers."), { code: "CHAT_EML_INVALID" });
  const headers = parseHeaders(raw.slice(0, split)), body = raw.slice(split).replace(/^\r?\n\r?\n/, "");
  const parsed = parseEntity("Content-Type: " + (headers["content-type"] || "text/plain") + "\r\nContent-Transfer-Encoding: " + (headers["content-transfer-encoding"] || "7bit") + "\r\n\r\n" + body);
  const bodyText = (parsed.plain.filter(Boolean).join("\n\n") || parsed.html.filter(Boolean).join("\n\n")).trim();
  if (!bodyText && parsed.attachments.length === 0) throw Object.assign(new Error("No readable email body or supported attachment was found."), { code: "CHAT_EML_EMPTY" });
  const fields = [["From","from"],["To","to"],["Cc","cc"],["Date","date"],["Subject","subject"],["Reply-To","reply-to"]].map(([label,key]) => headers[key] ? label + ": " + decodeHeaderWords(headers[key]).slice(0, 2000) : "");
  const attachmentLines = parsed.attachments.map((item,index) => "Attachment " + (index + 1) + ": " + item.fileName + " (" + item.mimeType + ", " + item.encodedBytes + " encoded bytes)");
  const text = [...fields.filter(Boolean), ...attachmentLines, "Email body:", bodyText || "[No readable email body; analyze supported attachments only.]"].join("\n");
  if (text.length > 100_000) throw Object.assign(new Error("Extracted email text exceeds the 100,000 character limit."), { code: "CHAT_EML_TEXT_TOO_LARGE", statusCode: 413 });
  const attachments = parsed.attachments.map(({ fileName, mimeType, bytes }) => ({ fileName, mimeType, bytes }));
  return { text, subject: decodeHeaderWords(headers.subject || "").slice(0, 500), attachmentCount: attachments.length, attachments, partCount, expandedBytes, extractedCharacters: text.length };
}

function extractMboxArchive(fileBuffer) {
  const MAX_MESSAGES = 50, MAX_ATTACHMENTS = 10, MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024, MAX_TEXT = 100_000, MAX_EXPANDED_BYTES = 20 * 1024 * 1024;
  if (!Buffer.isBuffer(fileBuffer) || !fileBuffer.length || fileBuffer.length > 15 * 1024 * 1024) throw Object.assign(new Error("MBOX archive is empty or exceeds the 15 MB limit."), { code: "CHAT_MBOX_SIZE_INVALID", statusCode: 413 });
  const raw = fileBuffer.toString("latin1"), separator = /^From [^\r\n]*\r?$/gm, boundaries = [];
  let match;
  while ((match = separator.exec(raw)) !== null) {
    boundaries.push({ index: match.index, end: separator.lastIndex });
    if (boundaries.length > 5000) throw Object.assign(new Error("MBOX archive contains more than 5,000 message separators."), { code: "CHAT_MBOX_MESSAGES_TOO_MANY", statusCode: 413 });
  }
  if (!boundaries.length || boundaries[0].index !== 0) throw Object.assign(new Error("The file is not a supported Unix MBOX mailbox archive."), { code: "CHAT_MBOX_FORMAT_INVALID" });
  const messages = [], attachments = [];
  let extractedCharacters = 0, expandedBytes = 0, attachmentBytes = 0, skippedMessages = 0;
  const availableMessageCount = boundaries.length;
  for (let index = 0; index < Math.min(boundaries.length, MAX_MESSAGES); index += 1) {
    const start = boundaries[index].end;
    const end = index + 1 < boundaries.length ? boundaries[index + 1].index : raw.length;
    const source = raw.slice(start, end).replace(/^\r?\n/, "").replace(/(?:\r?\n)+$/, "");
    if (!source.trim()) { skippedMessages += 1; continue; }
    try {
      const parsed = extractEmlMessage(Buffer.from(source, "latin1"));
      expandedBytes += parsed.expandedBytes;
      if (expandedBytes > MAX_EXPANDED_BYTES) throw Object.assign(new Error("MBOX decoded content exceeds the 20 MB expanded limit."), { code: "CHAT_MBOX_EXPANSION_LIMIT", statusCode: 413 });
      const remaining = MAX_TEXT - extractedCharacters;
      if (remaining <= 0) break;
      const boundedText = parsed.text.slice(0, remaining);
      messages.push(boundedText);
      extractedCharacters += boundedText.length;
      for (const attachment of parsed.attachments) {
        if (attachments.length >= MAX_ATTACHMENTS || attachment.bytes.length > 5 * 1024 * 1024 || attachmentBytes + attachment.bytes.length > MAX_ATTACHMENT_BYTES) continue;
        attachments.push(attachment);
        attachmentBytes += attachment.bytes.length;
      }
      if (boundedText.length < parsed.text.length) break;
    } catch (error) {
      if (Number(error?.statusCode) === 413) throw error;
      skippedMessages += 1;
    }
  }
  if (!messages.length) throw Object.assign(new Error("No readable email messages were found in this MBOX archive."), { code: "CHAT_MBOX_EMPTY" });
  const truncated = availableMessageCount > messages.length || extractedCharacters >= MAX_TEXT;
  const truncationNote = truncated ? "\n\n[MBOX extraction was bounded: up to 50 readable emails and 10 supported attachments. The full mailbox may contain additional content.]" : "";
  const text = messages.map((item, index) => "===== MBOX EMAIL " + (index + 1) + " =====\n" + item).join("\n\n").slice(0, Math.max(0, MAX_TEXT - truncationNote.length)) + truncationNote;
  return { text, messages: messages.length, availableMessageCount, attachments, attachmentCount: attachments.length, extractedAttachmentBytes: attachmentBytes, extractedCharacters: text.length, skippedMessages, expandedBytes, truncated };
}

function extractOutlookMsg(fileBuffer) {
  const MAX_ATTACHMENTS = 100, MAX_ATTACHMENT_METADATA_BYTES = 20 * 1024 * 1024;
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length < 512 || !fileBuffer.subarray(0, 8).equals(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]))) {
    throw Object.assign(new Error("The file is not a valid Outlook MSG compound document."), { code: "CHAT_MSG_SIGNATURE_INVALID" });
  }
  let info, reader;
  try {
    reader = new MsgReader(fileBuffer);
    info = reader.getFileData();
  } catch {
    throw Object.assign(new Error("The Outlook MSG file is malformed or could not be parsed."), { code: "CHAT_MSG_PARSE_FAILED" });
  }
  if (!info || info.dataType !== "msg") throw Object.assign(new Error("The file does not contain a supported Outlook message."), { code: "CHAT_MSG_FORMAT_INVALID" });
  const safeText = (value, max = 4000) => typeof value === "string" ? value.replace(/\u0000/g, "").replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
  const stripHtml = (html) => html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
  const sender = [safeText(info.senderName, 300), safeText(info.senderEmail, 320)].filter(Boolean).join(" <") + (info.senderName && info.senderEmail ? ">" : "");
  const recipients = (Array.isArray(info.recipients) ? info.recipients : []).slice(0, MAX_ATTACHMENTS).map((item) => {
    const name = safeText(item?.name, 320), email = safeText(item?.email, 320), type = safeText(item?.recipType, 20).toUpperCase();
    return [type || "RECIPIENT", name || email].filter(Boolean).join(": ");
  }).filter(Boolean);
  const attachments = Array.isArray(info.attachments) ? info.attachments : [];
  if (attachments.length > MAX_ATTACHMENTS) throw Object.assign(new Error("Outlook email contains more than 100 attachments."), { code: "CHAT_MSG_ATTACHMENTS_TOO_MANY", statusCode: 413 });
  let attachmentMetadataBytes = 0, extractedAttachmentBytes = 0;
  const attachmentLines = [], extractedAttachments = [];
  for (let index = 0; index < attachments.length; index += 1) {
    const item = attachments[index], fileName = safeText(item?.fileName || item?.fileNameShort || "unnamed attachment", 180).replace(/[\\/]/g, "_");
    const contentLength = Number(item?.contentLength || 0);
    if (Number.isFinite(contentLength) && contentLength > 0) attachmentMetadataBytes += contentLength;
    attachmentLines.push("Attachment " + (index + 1) + ": " + fileName + " (" + (Number.isFinite(contentLength) ? contentLength : 0) + " bytes)");
    if (extractedAttachments.length >= 10 || (Number.isFinite(contentLength) && (contentLength > 5 * 1024 * 1024 || extractedAttachmentBytes + contentLength > 15 * 1024 * 1024))) continue;
    try {
      const attachment = reader.getAttachment(item), content = attachment?.content;
      if (content && content.byteLength <= 5 * 1024 * 1024 && extractedAttachmentBytes + content.byteLength <= 15 * 1024 * 1024) { const bytes = Buffer.from(content); extractedAttachments.push({ fileName, mimeType: safeText(item?.attachMimeTag, 120) || "application/octet-stream", bytes }); extractedAttachmentBytes += bytes.length; }
    } catch { /* unreadable MSG attachments remain listed as metadata only */ }
  }
  if (attachmentMetadataBytes > MAX_ATTACHMENT_METADATA_BYTES) throw Object.assign(new Error("Outlook email attachment metadata exceeds the 20 MB aggregate limit."), { code: "CHAT_MSG_ATTACHMENTS_TOO_LARGE", statusCode: 413 });
  const subject = safeText(info.subject, 500);
  const body = typeof info.body === "string" ? info.body : "";
  const htmlSource = typeof info.bodyHtml === "string" ? info.bodyHtml : info.html instanceof Uint8Array ? Buffer.from(info.html).toString("utf8") : "";
  const bodyHtml = htmlSource ? stripHtml(htmlSource) : "";
  const bodyText = (body.trim() || bodyHtml).trim();
  if (!bodyText && attachments.length === 0) throw Object.assign(new Error("No readable Outlook email body or attachment was found."), { code: "CHAT_MSG_EMPTY" });
  const date = safeText(info.clientSubmitTime || info.messageDeliveryTime || info.creationTime || info.lastModificationTime, 120);
  const fields = [
    sender ? "From: " + sender : "",
    recipients.length ? "Recipients: " + recipients.join("; ") : "",
    subject ? "Subject: " + subject : "",
    date ? "Date: " + date : "",
  ];
  const text = [...fields.filter(Boolean), ...attachmentLines, "Email body:", bodyText || "[No readable email body; analyze supported attachments only.]"].join("\n");
  if (text.length > 100_000) throw Object.assign(new Error("Extracted Outlook email text exceeds the 100,000 character limit."), { code: "CHAT_MSG_TEXT_TOO_LARGE", statusCode: 413 });
  return { text, subject, attachmentCount: attachments.length, attachments: extractedAttachments, recipientCount: recipients.length, attachmentMetadataBytes, extractedAttachmentBytes, extractedCharacters: text.length };
}

function extractOutlookPst(fileBuffer) {
  const MAX_MESSAGES = 50, MAX_ATTACHMENTS = 10, MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024, MAX_TEXT = 100_000, MAX_DEPTH = 12, MAX_FOLDERS = 200, MAX_SCANNED_ITEMS = 500;
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length < 514 || fileBuffer.subarray(0, 4).toString("ascii") !== "!BDN") {
    throw Object.assign(new Error("The file is not a valid Outlook PST mailbox archive."), { code: "CHAT_PST_SIGNATURE_INVALID" });
  }
  const PSTFile = PSTExtractor.PSTFile || PSTExtractor.default?.PSTFile;
  if (typeof PSTFile !== "function") throw Object.assign(new Error("The Outlook PST parser is unavailable."), { code: "CHAT_PST_PARSER_UNAVAILABLE", statusCode: 503 });
  let pst;
  try { pst = new PSTFile(fileBuffer); }
  catch { throw Object.assign(new Error("The Outlook PST file is encrypted, corrupt, incomplete or uses an unsupported format."), { code: "CHAT_PST_PARSE_FAILED" }); }
  const safe = (value, max = 500) => typeof value === "string" ? value.replace(/\u0000/g, "").replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
  const messages = [], attachments = [];
  let extractedTextCharacters = 0, extractedAttachmentBytes = 0, scannedMessages = 0, skippedItems = 0, folderCount = 0;
  const collectAttachment = (item) => {
    const fileName = safe(item?.longFilename || item?.filename || "pst-attachment", 180).replace(/[\\/]/g, "_");
    const mimeType = safe(item?.mimeTag, 120) || "application/octet-stream";
    const sizeBytes = Number(item?.filesize || item?.size || 0);
    if (!fileName || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > 5 * 1024 * 1024 || attachments.length >= MAX_ATTACHMENTS || extractedAttachmentBytes + sizeBytes > MAX_ATTACHMENT_BYTES) return null;
    const stream = item.fileInputStream;
    if (!stream || typeof stream.readCompletely !== "function") return null;
    const bytes = Buffer.alloc(sizeBytes);
    stream.readCompletely(bytes);
    if (bytes.length !== sizeBytes) return null;
    extractedAttachmentBytes += bytes.length;
    return { fileName, mimeType, bytes };
  };
  const walk = (folder, pathParts = [], depth = 0) => {
    if (!folder || depth > MAX_DEPTH || messages.length >= MAX_MESSAGES || folderCount >= MAX_FOLDERS || scannedMessages >= MAX_SCANNED_ITEMS) return;
    folderCount += 1;
    const folderName = safe(folder.displayName, 120);
    const folderPath = [...pathParts, folderName].filter(Boolean).join("/");
    if (folder.hasSubfolders) {
      let children = [];
      try { children = folder.getSubFolders() || []; } catch { children = []; }
      for (const child of children.slice(0, 50)) {
        if (messages.length >= MAX_MESSAGES || folderCount >= MAX_FOLDERS || scannedMessages >= MAX_SCANNED_ITEMS) break;
        walk(child, [...pathParts, folderName].filter(Boolean), depth + 1);
      }
    }
    const count = Math.max(0, Math.min(Number(folder.contentCount) || 0, 100_000));
    for (let index = 0; index < count && messages.length < MAX_MESSAGES && scannedMessages < MAX_SCANNED_ITEMS; index += 1) {
      let item;
      try { item = folder.getNextChild(); } catch { skippedItems += 1; continue; }
      if (!item) break;
      scannedMessages += 1;
      if (typeof item.getAttachment !== "function") { skippedItems += 1; continue; }
      let subject = "", senderName = "", senderEmail = "", body = "", displayTo = "", displayCC = "", submittedAt = null, attachmentCount = 0;
      try {
        subject = safe(item.subject, 500); senderName = safe(item.senderName, 250); senderEmail = safe(item.senderEmailAddress, 320);
        displayTo = safe(item.displayTo, 1000); displayCC = safe(item.displayCC, 1000);
        const rawBody = typeof item.body === "string" ? item.body : "";
        body = rawBody.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim().slice(0, MAX_TEXT);
        submittedAt = item.clientSubmitTime instanceof Date && !Number.isNaN(item.clientSubmitTime.getTime()) ? item.clientSubmitTime : null;
        attachmentCount = Math.max(0, Math.min(Number(item.numberOfAttachments) || 0, 100));
      } catch { skippedItems += 1; continue; }
      const header = [
        "Folder: " + folderPath,
        senderName || senderEmail ? "From: " + [senderName, senderEmail].filter(Boolean).join(" <") + (senderName && senderEmail ? ">" : "") : "",
        displayTo ? "To: " + displayTo : "",
        displayCC ? "CC: " + displayCC : "",
        subject ? "Subject: " + subject : "",
        submittedAt ? "Date: " + submittedAt.toISOString() : "",
      ].filter(Boolean);
      const attachmentLines = [];
      for (let attachmentIndex = 0; attachmentIndex < attachmentCount; attachmentIndex += 1) {
        try {
          const attachment = item.getAttachment(attachmentIndex);
          const fileName = safe(attachment?.longFilename || attachment?.filename || "unnamed attachment", 180).replace(/[\\/]/g, "_");
          const sizeBytes = Number(attachment?.filesize || attachment?.size || 0);
          attachmentLines.push("Attachment: " + fileName + " (" + (Number.isFinite(sizeBytes) ? sizeBytes : 0) + " bytes)");
          if (attachments.length < MAX_ATTACHMENTS) {
            const extracted = collectAttachment(attachment);
            if (extracted) attachments.push({ ...extracted, messageIndex: messages.length + 1, folderPath, subject });
          }
        } catch { skippedItems += 1; }
      }
      const messageText = [...header, ...attachmentLines, "Email body:", body || "[No readable body text.]"].join("\n");
      const remaining = MAX_TEXT - extractedTextCharacters;
      if (remaining <= 0) break;
      const boundedText = messageText.length > remaining ? messageText.slice(0, remaining) : messageText;
      extractedTextCharacters += boundedText.length;
      messages.push({ folderPath, subject, sender: senderName || senderEmail, text: boundedText, attachmentCount });
    }
  };
  try { walk(pst.getRootFolder()); }
  catch { throw Object.assign(new Error("The Outlook PST mailbox could not be traversed safely."), { code: "CHAT_PST_TRAVERSAL_FAILED" }); }
  if (!messages.length) throw Object.assign(new Error("No readable email messages were found in this PST archive."), { code: "CHAT_PST_EMPTY" });
  return { text: messages.map((item, index) => "===== EMAIL " + (index + 1) + " =====\n" + item.text).join("\n\n"), messages, attachments, messageCount: messages.length, scannedMessages, skippedItems, attachmentCount: listedAttachmentCount, extractedAttachmentBytes, extractedTextCharacters, truncated: scannedMessages > messages.length || messages.length >= MAX_MESSAGES || folderCount >= MAX_FOLDERS || scannedMessages >= MAX_SCANNED_ITEMS || extractedTextCharacters >= MAX_TEXT, folderCount };
}

function validateEmailOfficeZipArchive(zipBuffer) {
  const minEocd = Math.max(0, zipBuffer.length - 65_557);
  let eocd = -1;
  for (let offset = zipBuffer.length - 22; offset >= minEocd; offset -= 1) {
    if (zipBuffer.readUInt32LE(offset) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0 || eocd + 22 > zipBuffer.length) throw Object.assign(new Error("Email XLSX attachment is not a valid ZIP package."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
  const disk = zipBuffer.readUInt16LE(eocd + 4), centralDisk = zipBuffer.readUInt16LE(eocd + 6), diskEntries = zipBuffer.readUInt16LE(eocd + 8), entryCount = zipBuffer.readUInt16LE(eocd + 10);
  const centralSize = zipBuffer.readUInt32LE(eocd + 12), centralOffset = zipBuffer.readUInt32LE(eocd + 16);
  if (disk || centralDisk || diskEntries !== entryCount || entryCount > 500 || centralOffset + centralSize > eocd || entryCount === 0) throw Object.assign(new Error("Email XLSX attachment has an unsupported or oversized ZIP directory."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_LIMIT", statusCode: 413 });
  let offset = centralOffset, expandedBytes = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > zipBuffer.length || zipBuffer.readUInt32LE(offset) !== 0x02014b50) throw Object.assign(new Error("Email XLSX attachment contains a malformed ZIP entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    const flags = zipBuffer.readUInt16LE(offset + 8), method = zipBuffer.readUInt16LE(offset + 10), compressedSize = zipBuffer.readUInt32LE(offset + 20), uncompressedSize = zipBuffer.readUInt32LE(offset + 24);
    const nameLength = zipBuffer.readUInt16LE(offset + 28), extraLength = zipBuffer.readUInt16LE(offset + 30), commentLength = zipBuffer.readUInt16LE(offset + 32), localOffset = zipBuffer.readUInt32LE(offset + 42);
    const name = zipBuffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    if (!nameLength || offset + 46 + nameLength + extraLength + commentLength > zipBuffer.length || !name || name.startsWith("/") || name.includes("\\") || name.split("/").includes("..") || (flags & 1) || ![0, 8].includes(method) || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) throw Object.assign(new Error("Email XLSX attachment contains an unsafe or unsupported ZIP entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    if (uncompressedSize > 5 * 1024 * 1024 || (uncompressedSize > 0 && (compressedSize === 0 || uncompressedSize / compressedSize > 100))) throw Object.assign(new Error("Email XLSX attachment contains an oversized compressed entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_LIMIT", statusCode: 413 });
    expandedBytes += uncompressedSize;
    if (expandedBytes > 20 * 1024 * 1024) throw Object.assign(new Error("Email XLSX attachment expands beyond the 20 MB limit."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_LIMIT", statusCode: 413 });
    if (localOffset + 30 > zipBuffer.length || zipBuffer.readUInt32LE(localOffset) !== 0x04034b50) throw Object.assign(new Error("Email XLSX attachment contains a malformed local ZIP header."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    const localNameLength = zipBuffer.readUInt16LE(localOffset + 26), localExtraLength = zipBuffer.readUInt16LE(localOffset + 28);
    if (localOffset + 30 + localNameLength + localExtraLength + compressedSize > zipBuffer.length) throw Object.assign(new Error("Email XLSX attachment contains an out-of-range ZIP entry."), { code: "CHAT_EMAIL_OFFICE_ARCHIVE_INVALID" });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return { entryCount, expandedBytes };
}

async function extractEmailAttachmentContent(attachment) {
  const fileName = String(attachment?.fileName || "email-attachment").replace(/[\\/\r\n]/g, "_").slice(0, 120);
  const bytes = Buffer.isBuffer(attachment?.bytes) ? attachment.bytes : Buffer.from(attachment?.bytes || []);
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) return { status: "skipped", reason: "attachment_size_unsupported", fileName };
  const extension = fileName.toLowerCase().match(/\.[a-z0-9]{1,10}$/)?.[0] || "";
  const imageMime = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "image/jpeg"
    : bytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) ? "image/png"
    : ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii")) ? "image/gif"
    : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP" ? "image/webp" : null;
  if (imageMime) return { status: "image", fileName, mimeType: imageMime, data: bytes.toString("base64"), sizeBytes: bytes.length };
  let text = "", inputType = "email_attachment", metadata = {};
  try {
    if (extension === ".pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-") {
      const parsed = await pdfParse(bytes, { max: 0 }); text = parsed.text || ""; metadata.pageCount = parsed.numpages ?? null;
    } else if (extension === ".docx" && bytes.subarray(0, 2).toString("ascii") === "PK") {
      validateEmailOfficeZipArchive(bytes);
      const parsed = await mammoth.extractRawText({ buffer: bytes }); text = parsed.value || "";
    } else if ([".txt", ".md", ".log", ".csv"].includes(extension) && !bytes.includes(0)) {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (extension === ".csv") {
        const rows = [];
        for await (const row of Readable.from([text]).pipe(csvParser({ maxRowBytes: 1024 * 1024 }))) {
          rows.push(Object.entries(row).map(([key, value]) => String(key) + ": " + String(value).slice(0, 2000)).join(" | "));
          if (rows.length >= 5000) break;
        }
        text = rows.join("\n");
      }
    } else if (extension === ".xlsx" && bytes.subarray(0, 2).toString("ascii") === "PK") {
      const archiveMetrics = validateEmailOfficeZipArchive(bytes);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(bytes);
      const rows = [];
      let rowCount = 0;
      for (const worksheet of workbook.worksheets.slice(0, 20)) {
        rows.push("[Sheet: " + worksheet.name + "]");
        worksheet.eachRow({ includeEmpty: false }, (row) => {
          rowCount += 1;
          if (rowCount > 5000) throw Object.assign(new Error("Email spreadsheet attachment exceeds the 5,000 row limit."), { code: "CHAT_EMAIL_ATTACHMENT_ROWS_TOO_MANY", statusCode: 413 });
          const values = row.values.slice(1, 101).map((value) => {
            if (value === null || value === undefined) return "";
            if (typeof value === "object") {
              if ("text" in value) return String(value.text ?? "");
              if ("result" in value) return String(value.result ?? "");
              if ("richText" in value) return value.richText.map((part) => part.text || "").join("");
              return JSON.stringify(value);
            }
            return String(value);
          });
          rows.push(values.join("\t"));
        });
      }
      text = rows.join("\n"); metadata = { sheetCount: Math.min(workbook.worksheets.length, 20), rowCount, archiveEntryCount: archiveMetrics.entryCount, expandedBytes: archiveMetrics.expandedBytes };
    } else if (extension === ".json") {
      const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      const inspected = inspectStructuredJson(value);
      text = JSON.stringify(value, null, 2); metadata = { ...inspected, format: "json" };
    } else if (extension === ".xml") {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      metadata = { ...inspectStructuredXml(text), format: "xml" };
    } else if ([".html", ".htm", ".xhtml"].includes(extension)) {
      const html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      text = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/[ \t]+/g, " ").replace(/\s{2,}/g, "\n").trim();
    } else if (extension === ".zip" && bytes.subarray(0, 2).toString("ascii") === "PK") {
      const parsed = extractDeveloperProjectZip(bytes); text = parsed.text || ""; metadata = { includedFiles: parsed.includedFiles, skippedEntries: parsed.skippedEntries };
    } else if (DEVELOPER_TEXT_EXTENSIONS.has(extension) && !bytes.includes(0)) {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); metadata.sourceFile = true;
    } else if (extension === ".pptx" && bytes.subarray(0, 2).toString("ascii") === "PK") {
      const parsed = extractPresentationPptx(bytes); text = parsed.text || ""; metadata.slideCount = parsed.slideCount ?? null;
    } else if (extension === ".epub" && bytes.subarray(0, 2).toString("ascii") === "PK") {
      const parsed = extractEpubArchive(bytes); text = parsed.text || ""; metadata.chapterCount = parsed.chapterCount ?? null;
    } else if ([".mhtml", ".mht"].includes(extension)) {
      const parsed = extractMhtmlArchive(bytes); text = parsed.text || ""; metadata.title = parsed.title || null;
    } else {
      return { status: "skipped", reason: "unsupported_attachment_type", fileName, mimeType: attachment?.mimeType || "application/octet-stream", sizeBytes: bytes.length };
    }
  } catch (error) {
    return { status: "failed", reason: error?.code || "email_attachment_parse_failed", fileName };
  }
  text = String(text || "").replace(/\u0000/g, "").trim();
  if (!text) return { status: "skipped", reason: "no_extractable_text", fileName, sizeBytes: bytes.length };
  if (text.length > 50_000) text = text.slice(0, 50_000) + "\n[Attachment text truncated at 50,000 characters.]";
  return { status: "document", fileName, mimeType: attachment?.mimeType || "application/octet-stream", text, sizeBytes: bytes.length, inputType, metadata };
}

const DEVELOPER_TEXT_EXTENSIONS = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp", ".hpp", ".cs", ".go", ".rs", ".php", ".rb", ".html", ".css", ".scss", ".vue", ".svelte", ".json", ".xml", ".yaml", ".yml", ".toml", ".ini", ".sql", ".prisma", ".graphql", ".sh", ".bash", ".ps1", ".bat", ".md", ".mdx", ".txt", ".gitignore", ".dockerignore", ".editorconfig", ".npmrc", ".nvmrc", ".properties", ".gradle", ".kt", ".swift", ".dart", ".ipynb"]);
const DEVELOPER_SKIP_DIRS = new Set(["node_modules", ".git", ".svn", ".hg", "dist", "build", "coverage", ".next", ".nuxt", "vendor", "target", ".venv", "venv", "__pycache__", ".idea", ".vscode"]);
function extractDeveloperProjectTar(archiveBuffer, gzip = false) {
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

function extractDeveloperProjectZip(zipBuffer) {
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


export function createMainAIController({ mainAIService, chatAIUtilityService = null, progressService = null, chatDataService = null, activityService = null, serverStorageRoot = null, providerManager = null } = {}) {
  if (!mainAIService || typeof mainAIService.generate !== "function") {
    throw new TypeError("Main AI service is required.");
  }

  return Object.freeze({
    async status(_req, res) {
      try {
        return res.status(200).json({ success: true, data: await mainAIService.getStatus() });
      } catch {
        return res.status(503).json({ success: false, message: "Main AI status is temporarily unavailable.", code: "AI_STATUS_UNAVAILABLE" });
      }
    },

    async progress(req, res) {
      const progressId = String(req.params?.progressId || "");
      if (!/^[0-9a-f-]{36}$/i.test(progressId)) {
        return res.status(400).json({ success: false, code: "AI_PROGRESS_ID_INVALID", message: "A valid progress ID is required." });
      }
      if (!progressService) {
        return res.status(503).json({ success: false, code: "AI_PROGRESS_UNAVAILABLE", message: "AI progress reporting is unavailable." });
      }
      try {
        const data = await progressService.get(progressId, req.auth?.userId);
        if (!data) return res.status(404).json({ success: false, code: "AI_PROGRESS_NOT_FOUND", message: "Progress was not found or has expired." });
        return res.status(200).json({ success: true, data });
      } catch {
        return res.status(503).json({ success: false, code: "AI_PROGRESS_UNAVAILABLE", message: "AI progress is temporarily unavailable." });
      }
    },

    async chat(req, res) {
      let message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
      const actorUserId = req.auth?.userId ?? null;
      const requestId = req.requestId || req.id || req.headers?.["x-request-id"] || null;
      const storageReferences = req.body?.storageAttachments;
      let persistedUserMessage = null;
      let turnCompleted = false;
      if (chatDataService && actorUserId && req.body?.conversationId) {
        const fileNames = [];
        for (const [field, value] of Object.entries(req.body || {})) {
          if (["images", "documents", "htmlDocuments", "spreadsheets", "structuredData", "developerProjects", "developerFiles"].includes(field) && Array.isArray(value)) {
            for (const item of value) if (item?.fileName) fileNames.push(String(item.fileName).slice(0, 180));
          } else if (value && typeof value === "object" && typeof value.fileName === "string") {
            fileNames.push(value.fileName.slice(0, 180));
          }
        }
        const initialContent = [message, ...[...new Set(fileNames)].map((name) => `[Attachment: ${name}]`)].filter(Boolean).join("\n");
        try {
          persistedUserMessage = await chatDataService.beginTurn({
            userId: actorUserId,
            conversationId: req.body.conversationId,
            profileId: req.body?.profileId ?? null,
            userMessage: initialContent,
            attachments: Array.isArray(storageReferences) ? storageReferences : [],
            idempotencyKey: req.body?.idempotencyKey || requestId,
            retryOfMessageId: req.body?.retryOfMessageId ?? null,
            retryAttempt: req.body?.retryAttempt === true,
          });
          if (persistedUserMessage?.duplicateRequest) {
            if (persistedUserMessage.existingAssistant) {
              const previousAssistant = persistedUserMessage.existingAssistant;
              return res.status(200).json({
                success: true,
                message: "The previous Chat AI request was already completed.",
                duplicate: true,
                data: {
                  reply: previousAssistant.content,
                  provider: previousAssistant.provider ?? null,
                  model: previousAssistant.model ?? null,
                  generatedFiles: Array.isArray(previousAssistant.attachments) ? previousAssistant.attachments : [],
                },
                userMessageId: persistedUserMessage.id,
              });
            }
            return res.status(409).json({
              success: false,
              code: "CHAT_REQUEST_ALREADY_IN_PROGRESS",
              message: "This Chat AI request is already being processed.",
              userMessageId: persistedUserMessage.id,
            });
          }
          res.once("finish", () => {
            if (Number(res.statusCode) >= 400 && !turnCompleted && persistedUserMessage?.id) {
              void chatDataService.failTurn({
                userId: actorUserId,
                conversationId: req.body.conversationId,
                userMessageId: persistedUserMessage.id,
                error: `Chat request validation or processing failed (HTTP ${res.statusCode}).`,
              }).catch((persistenceError) => console.error("Unable to persist failed Chat AI request status.", persistenceError));
            }
          });
        } catch (persistenceError) {
          const status = Number(persistenceError?.statusCode);
          return res.status(status >= 400 && status <= 599 ? status : 500).json({
            success: false,
            code: persistenceError?.code || "CHAT_MESSAGE_PERSISTENCE_FAILED",
            message: persistenceError?.message || "Unable to persist this chat message.",
          });
        }
      }
      if (storageReferences !== undefined) {
        if (!Array.isArray(storageReferences) || storageReferences.length < 1 || storageReferences.length > 100) {
          return res.status(400).json({ success: false, code: "CHAT_STORAGE_REFERENCES_INVALID", message: "Storage attachment references are invalid." });
        }
        if (!providerManager || typeof providerManager.getFile !== "function" || !Number.isSafeInteger(Number(actorUserId)) || Number(actorUserId) < 1) {
          return res.status(503).json({ success: false, code: "CHAT_STORAGE_UNAVAILABLE", message: "Authenticated Storage providers are not configured for Chat AI." });
        }
        try {
          const arrayFields = new Set(["images", "documents", "htmlDocuments", "spreadsheets", "structuredData", "developerProjects", "developerFiles"]);
          const singleFields = new Set(["ebook", "mhtml", "email", "outlookMsg", "pst", "mbox", "presentation", "audio", "video"]);
          const seen = new Set();
          let totalStorageBytes = 0;
          for (const reference of storageReferences) {
            const field = String(reference?.inputField || "");
            const fileId = String(reference?.id || "");
            const fileName = String(reference?.fileName || "attachment").slice(0, 180);
            if ((!arrayFields.has(field) && !singleFields.has(field)) || !parseStorageFileReference(fileId, actorUserId)) {
              throw Object.assign(new Error("A Chat attachment reference is invalid."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
            }
            const index = reference?.inputIndex === null || reference?.inputIndex === undefined ? null : Number(reference.inputIndex);
            if (arrayFields.has(field) && (!Number.isSafeInteger(index) || index < 0 || index > 99)) {
              throw Object.assign(new Error("A Chat attachment index is invalid."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
            }
            if (singleFields.has(field) && index !== null) {
              throw Object.assign(new Error("A single-file attachment must not include an array index."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
            }
            const uniqueKey = field + ":" + (index === null ? "single" : index);
            if (seen.has(uniqueKey)) throw Object.assign(new Error("Duplicate Chat attachment references were received."), { code: "CHAT_STORAGE_REFERENCE_DUPLICATE", statusCode: 400 });
            seen.add(uniqueKey);
            const storageReference = parseStorageFileReference(fileId, actorUserId);
            if (!storageReference) throw Object.assign(new Error("A Chat attachment reference is invalid or does not belong to this user."), { code: "CHAT_STORAGE_REFERENCE_INVALID", statusCode: 400 });
            const storedFile = await providerManager.getFile({ key: storageReference.key }, storageReference.providerId);
            const bytes = Buffer.isBuffer(storedFile?.body) ? storedFile.body : Buffer.from(storedFile?.body || []);
            if (!bytes.length) throw Object.assign(new Error("A referenced file was not found in your Storage provider."), { code: "CHAT_STORAGE_FILE_NOT_FOUND", statusCode: 404 });
            totalStorageBytes += bytes.length;
            if (totalStorageBytes > 40 * 1024 * 1024) throw Object.assign(new Error("Combined Chat storage attachments exceed 40 MB."), { code: "CHAT_STORAGE_ATTACHMENTS_TOO_LARGE", statusCode: 413 });
            const mimeType = storedFile?.contentType || mimeFor(fileName);
            const attachment = { fileName, dataUrl: "data:" + mimeType + ";base64," + bytes.toString("base64") };
            if (arrayFields.has(field)) {
              const values = Array.isArray(req.body[field]) ? [...req.body[field]] : [];
              values[index] = attachment;
              req.body[field] = values;
            } else {
              if (req.body[field] !== undefined && req.body[field] !== null) throw Object.assign(new Error("The request contains both inline and Storage references for the same attachment."), { code: "CHAT_STORAGE_REFERENCE_CONFLICT", statusCode: 400 });
              req.body[field] = attachment;
            }
          }
          try {
            await activityService?.record?.({ actorUserId, actorType: "USER", module: "AI", action: "ai.chat.storage_attachments.resolved", entityType: "chat_request", outcome: "SUCCESS", requestId, details: { attachmentCount: storageReferences.length, totalBytes: totalStorageBytes } });
          } catch { /* storage attachment audit must not interrupt Chat AI */ }
        } catch (error) {
          const status = Number(error?.statusCode);
          return res.status(status >= 400 && status <= 599 ? status : 400).json({
            success: false,
            code: error?.code || "CHAT_STORAGE_ATTACHMENT_RESOLUTION_FAILED",
            message: error?.message || "Chat attachments could not be loaded from Storage.",
          });
        }
      }
      const recordImageValidationFailure = async (code, mimeType = null) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: "USER", module: "AI",
            action: "ai.chat.image.validation_failed", entityType: "chat_request",
            outcome: "FAILURE", requestId,
            details: { inputType: "image", code, mimeType },
          });
        } catch { /* validation logging must not affect request handling */ }
      };
      const recordDocumentEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: ["ai.chat.document.received", "ai.chat.document.validated"].includes(action) ? "USER" : "AI",
            module: "AI", action, entityType: "chat_request", outcome, requestId, details,
          });
        } catch { /* document audit must never interrupt Chat AI */ }
      };
      const rawDocuments = Array.isArray(req.body?.documents) ? req.body.documents : [];
      const documents = [];
      const MAX_DOCUMENTS = 5, MAX_DOCUMENT_BYTES = 10 * 1024 * 1024, MAX_TOTAL_DOCUMENT_BYTES = 20 * 1024 * 1024, MAX_EXTRACTED_CHARS = 100_000;
      if (req.body?.documents !== undefined && (!Array.isArray(rawDocuments) || rawDocuments.length < 1 || rawDocuments.length > MAX_DOCUMENTS)) {
        await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { code: "CHAT_DOCUMENT_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_COUNT_INVALID", message: "Attach between 1 and 5 documents." });
      }
      let totalDocumentBytes = 0, totalExtractedChars = 0;
      for (let index = 0; index < rawDocuments.length; index += 1) {
        const item = rawDocuments[index];
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/vnd\.oasis\.opendocument\.text|text\/plain|text\/markdown|text\/x-yaml|text\/yaml|application\/x-yaml|application\/yaml|application\/sql|application\/x-sql|text\/x-sql|text\/x-log|application\/x-tex|text\/x-tex|text\/x-markdown|application\/octet-stream|application\/rtf|text\/rtf);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `document-${index + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, code: "CHAT_DOCUMENT_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_TYPE_INVALID", message: "Upload PDF, DOCX, ODT, TXT, RTF, Markdown, LOG, YAML, SQL or LaTeX documents only." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.toString("base64") !== encoded) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_DOCUMENT_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_INVALID", message: "Document data is malformed." });
        }
        if (bytes.length > MAX_DOCUMENT_BYTES || (totalDocumentBytes += bytes.length) > MAX_TOTAL_DOCUMENT_BYTES) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_DOCUMENT_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_DOCUMENT_TOO_LARGE", message: "Each document must be 10 MB or smaller and all documents together must be 20 MB or smaller." });
        }
        const isPdf = mimeType === "application/pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
        const isDocx = mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && bytes.subarray(0, 2).toString("ascii") === "PK";
        const isOdt = mimeType === "application/vnd.oasis.opendocument.text" && bytes.subarray(0, 2).toString("ascii") === "PK";
        const isRtf = ["application/rtf", "text/rtf"].includes(mimeType) && /^\{\\rtf[0-9]?/i.test(bytes.subarray(0, 32).toString("latin1"));
        const textDocumentExtensions = new Set([".txt", ".md", ".log", ".yaml", ".yml", ".sql", ".tex"]);
        const textDocumentMimeTypes = new Set(["text/plain", "text/markdown", "text/x-markdown", "text/x-yaml", "text/yaml", "application/x-yaml", "application/yaml", "application/sql", "application/x-sql", "text/x-sql", "text/x-log", "application/x-tex", "text/x-tex", "application/octet-stream"]);
        const extension = fileName.toLowerCase().match(/\.[^.]+$/)?.[0] || "";
        const isText = textDocumentMimeTypes.has(mimeType) && textDocumentExtensions.has(extension) && !bytes.includes(0);
        if (!(isPdf || isDocx || isOdt || isRtf || isText)) {
          await recordDocumentEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_DOCUMENT_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DOCUMENT_SIGNATURE_INVALID", message: "The document content does not match its declared file type." });
        }
        await recordDocumentEvent("ai.chat.document.received", "SUCCESS", { inputType: "document", fileName, mimeType, sizeBytes: bytes.length });
        await recordDocumentEvent("ai.chat.document.validated", "SUCCESS", { inputType: "document", fileName, mimeType, sizeBytes: bytes.length });
        await recordDocumentEvent("ai.chat.document.text_extraction_started", "STARTED", { fileName, mimeType });
        let extractedText = "", pageCount = null, browserTextProvided = false;
        try {
          if (isPdf) {
            const parsed = await pdfParse(bytes, { max: 0 });
            const clientExtractedText = typeof item?.extractedText === "string" ? item.extractedText.trim() : "";
            browserTextProvided = Boolean(clientExtractedText);
            if (clientExtractedText.length > 50_000) throw Object.assign(new Error("Client-extracted PDF text exceeds the 50,000 character limit."), { code: "CHAT_PDF_OCR_TEXT_TOO_LARGE", statusCode: 413 });
            extractedText = clientExtractedText || parsed.text || "";
            pageCount = parsed.numpages ?? null;
          } else if (isDocx) {
            const parsed = await mammoth.extractRawText({ buffer: bytes });
            extractedText = parsed.value || "";
          } else if (isOdt) {
            const parsed = extractOpenDocumentArchive(bytes, "application/vnd.oasis.opendocument.text", "odt");
            extractedText = parsed.text;
          } else if (isRtf) {
            extractedText = bytes.toString("latin1")
              .replace(/\\'[0-9a-f]{2}/gi, (value) => String.fromCharCode(Number.parseInt(value.slice(2), 16)))
              .replace(/\\u(-?\d+)\??/g, (_match, value) => String.fromCharCode((Number(value) + 65536) % 65536))
              .replace(/\\(par|line)\b ?/gi, "\n")
              .replace(/\\tab\b ?/gi, "\t")
              .replace(/\\([\\{}])/g, "$1")
              .replace(/\\[a-zA-Z]+-?\d* ?/g, "")
              .replace(/[{}]/g, "")
              .replace(/\\~/g, " ")
              .replace(/\\-/g, "")
              .trim();
          } else {
            extractedText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          }
          extractedText = extractedText.replace(/\u0000/g, "").trim();
          if (!extractedText) throw Object.assign(new Error("No readable text was found in this document."), { code: "CHAT_DOCUMENT_EMPTY" });
          if (extractedText.length > MAX_EXTRACTED_CHARS || totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) {
            throw Object.assign(new Error("Extracted document text exceeds the 100,000 character limit."), { code: "CHAT_DOCUMENT_TEXT_TOO_LARGE", statusCode: 413 });
          }
          totalExtractedChars += extractedText.length;
          documents.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, pageCount });
          await recordDocumentEvent("ai.chat.document.text_extracted", "SUCCESS", { fileName, mimeType, extractedCharacters: extractedText.length, pageCount, browserTextProvided });
        } catch (error) {
          await recordDocumentEvent("ai.chat.document.text_extraction_failed", "FAILURE", { fileName, mimeType, code: error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED", message: error?.message || "Unable to extract text from this document." });
        }
      }
      const recordHtmlDocumentEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.html_document.received", "ai.chat.html_document.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* HTML document audit must never interrupt Chat AI */ }
      };
      const rawHtmlDocuments = Array.isArray(req.body?.htmlDocuments) ? req.body.htmlDocuments : [];
      const htmlDocuments = [];
      const MAX_HTML_DOCUMENTS = 5, MAX_HTML_DOCUMENT_BYTES = 5 * 1024 * 1024, MAX_TOTAL_HTML_DOCUMENT_BYTES = 15 * 1024 * 1024;
      if (req.body?.htmlDocuments !== undefined && (!Array.isArray(rawHtmlDocuments) || rawHtmlDocuments.length < 1 || rawHtmlDocuments.length > MAX_HTML_DOCUMENTS)) {
        await recordHtmlDocumentEvent("ai.chat.html_document.validation_failed", "FAILURE", { code: "CHAT_HTML_DOCUMENT_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_HTML_DOCUMENT_COUNT_INVALID", message: "Attach between 1 and 5 HTML documents." });
      }
      let totalHtmlDocumentBytes = 0, totalHtmlExtractedCharacters = 0;
      const decodeHtmlEntities = (value) => value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (entity, token) => {
        const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
        if (token[0] !== "#") return named[token.toLowerCase()] ?? entity;
        const numeric = token[1]?.toLowerCase() === "x" ? Number.parseInt(token.slice(2), 16) : Number.parseInt(token.slice(1), 10);
        return Number.isFinite(numeric) && numeric > 0 && numeric <= 0x10ffff && !(numeric >= 0xd800 && numeric <= 0xdfff) ? String.fromCodePoint(numeric) : " ";
      });
      for (let index = 0; index < rawHtmlDocuments.length; index += 1) {
        const item = rawHtmlDocuments[index];
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(text\/html|application\/xhtml\+xml);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `web-document-${index + 1}.html`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match || !/\.(?:html?|xhtml)$/i.test(fileName)) {
          await recordHtmlDocumentEvent("ai.chat.html_document.validation_failed", "FAILURE", { fileName, code: "CHAT_HTML_DOCUMENT_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_HTML_DOCUMENT_TYPE_INVALID", message: "Upload HTML, HTM or XHTML documents only." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.toString("base64") !== encoded || bytes.includes(0)) {
          await recordHtmlDocumentEvent("ai.chat.html_document.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_HTML_DOCUMENT_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_HTML_DOCUMENT_INVALID", message: "HTML document data is malformed." });
        }
        if (bytes.length > MAX_HTML_DOCUMENT_BYTES || (totalHtmlDocumentBytes += bytes.length) > MAX_TOTAL_HTML_DOCUMENT_BYTES) {
          await recordHtmlDocumentEvent("ai.chat.html_document.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_HTML_DOCUMENT_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_HTML_DOCUMENT_TOO_LARGE", message: "Each HTML document must be 5 MB or smaller and all HTML documents together must be 15 MB or smaller." });
        }
        await recordHtmlDocumentEvent("ai.chat.html_document.received", "SUCCESS", { fileName, mimeType, sizeBytes: bytes.length });
        await recordHtmlDocumentEvent("ai.chat.html_document.validated", "SUCCESS", { fileName, mimeType, sizeBytes: bytes.length });
        await recordHtmlDocumentEvent("ai.chat.html_document.extraction_started", "STARTED", { fileName, mimeType });
        try {
          const html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          if (!/<(?:!doctype\s+html|html|head|body|title|main|article|p|div|h[1-6])\b/i.test(html)) throw Object.assign(new Error("The file does not contain recognizable HTML markup."), { code: "CHAT_HTML_DOCUMENT_INVALID" });
          const title = decodeHtmlEntities((html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 500);
          const metaDescription = decodeHtmlEntities((html.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i)?.[1] || html.match(/<meta\b[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']description["'][^>]*>/i)?.[1] || "").trim()).slice(0, 2000);
          const visibleHtml = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<(?:script|style|template|noscript|iframe|object|embed|svg|canvas|head)\b[^>]*\/?>/gi, " ").replace(/<br\b[^>]*>|<\/(?:p|div|section|article|main|li|h[1-6]|tr|td|th|blockquote)\s*>/gi, "\n").replace(/<[^>]*>/g, " ");
          const bodyText = decodeHtmlEntities(visibleHtml).replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
          const extractedText = [title ? "Title: " + title : "", metaDescription ? "Description: " + metaDescription : "", bodyText].filter(Boolean).join("\n");
          if (!extractedText) throw Object.assign(new Error("No readable text was found in this HTML document."), { code: "CHAT_HTML_DOCUMENT_EMPTY" });
          if (extractedText.length > 100_000 || totalHtmlExtractedCharacters + extractedText.length > 100_000) throw Object.assign(new Error("Extracted HTML text exceeds the 100,000 character limit."), { code: "CHAT_HTML_DOCUMENT_TEXT_TOO_LARGE", statusCode: 413 });
          totalHtmlExtractedCharacters += extractedText.length;
          htmlDocuments.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, inputType: "html_document" });
          await recordHtmlDocumentEvent("ai.chat.html_document.extracted", "SUCCESS", { fileName, mimeType, extractedCharacters: extractedText.length, titlePresent: Boolean(title), descriptionPresent: Boolean(metaDescription) });
        } catch (error) {
          await recordHtmlDocumentEvent("ai.chat.html_document.extraction_failed", "FAILURE", { fileName, mimeType, code: error?.code || "CHAT_HTML_DOCUMENT_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_HTML_DOCUMENT_EXTRACTION_FAILED", message: error?.message || "Unable to extract text from this HTML document." });
        }
      }
      const recordEbookEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.ebook.received", "ai.chat.ebook.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* eBook audit must never interrupt Chat AI */ }
      };
      const rawEbook = req.body?.ebook;
      let ebook = null;
      if (rawEbook !== undefined && rawEbook !== null) {
        const match = typeof rawEbook?.dataUrl === "string" ? rawEbook.dataUrl.match(/^data:application\/epub\+zip;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawEbook?.fileName || "book.epub").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\.epub$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded || bytes.subarray(0, 2).toString("ascii") !== "PK") {
          await recordEbookEvent("ai.chat.ebook.validation_failed", "FAILURE", { fileName, code: "CHAT_EPUB_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_EPUB_TYPE_INVALID", message: "Upload a valid EPUB eBook file." });
        }
        if (bytes.length > 15 * 1024 * 1024) {
          await recordEbookEvent("ai.chat.ebook.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_EPUB_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_EPUB_TOO_LARGE", message: "An EPUB eBook must be 15 MB or smaller." });
        }
        await recordEbookEvent("ai.chat.ebook.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordEbookEvent("ai.chat.ebook.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordEbookEvent("ai.chat.ebook.extraction_started", "STARTED", { fileName });
        try {
          const extracted = extractEpubArchive(bytes);
          ebook = { fileName, mimeType: "application/epub+zip", text: extracted.text, sizeBytes: bytes.length, metrics: extracted, inputType: "ebook" };
          await recordEbookEvent("ai.chat.ebook.extracted", "SUCCESS", { fileName, title: extracted.title || null, creator: extracted.creator || null, chapterCount: extracted.chapterCount, expandedBytes: extracted.expandedBytes, extractedCharacters: extracted.extractedCharacters });
        } catch (error) {
          await recordEbookEvent("ai.chat.ebook.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_EPUB_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_EPUB_EXTRACTION_FAILED", message: error?.message || "Unable to extract this EPUB eBook." });
        }
      }
      const recordMhtmlEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.mhtml.received", "ai.chat.mhtml.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* MHTML audit must never interrupt Chat AI */ }
      };
      const rawMhtml = req.body?.mhtml;
      let mhtml = null;
      if (rawMhtml !== undefined && rawMhtml !== null) {
        const match = typeof rawMhtml?.dataUrl === "string" ? rawMhtml.dataUrl.match(/^data:application\/x-mimearchive;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawMhtml?.fileName || "web-archive.mhtml").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\.(?:mhtml|mht)$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded) {
          await recordMhtmlEvent("ai.chat.mhtml.validation_failed", "FAILURE", { fileName, code: "CHAT_MHTML_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_MHTML_TYPE_INVALID", message: "Upload a valid MHTML or MHT web archive." });
        }
        if (bytes.length > 15 * 1024 * 1024) {
          await recordMhtmlEvent("ai.chat.mhtml.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_MHTML_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_MHTML_TOO_LARGE", message: "An MHTML web archive must be 15 MB or smaller." });
        }
        await recordMhtmlEvent("ai.chat.mhtml.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordMhtmlEvent("ai.chat.mhtml.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordMhtmlEvent("ai.chat.mhtml.extraction_started", "STARTED", { fileName });
        try {
          const extracted = extractMhtmlArchive(bytes);
          mhtml = { fileName, mimeType: "application/x-mimearchive", text: extracted.text, sizeBytes: bytes.length, metrics: extracted, inputType: "mhtml" };
          await recordMhtmlEvent("ai.chat.mhtml.extracted", "SUCCESS", { fileName, title: extracted.title || null, htmlPartCount: extracted.htmlPartCount, expandedBytes: extracted.expandedBytes, extractedCharacters: extracted.extractedCharacters });
        } catch (error) {
          await recordMhtmlEvent("ai.chat.mhtml.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_MHTML_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_MHTML_EXTRACTION_FAILED", message: error?.message || "Unable to extract this MHTML web archive." });
        }
      }
      const recordEmailEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* email audit must never interrupt Chat AI */ }
      };
      const rawEmail = req.body?.email;
      let email = null;
      if (rawEmail !== undefined && rawEmail !== null) {
        const match = typeof rawEmail?.dataUrl === "string" ? rawEmail.dataUrl.match(/^data:message\/rfc822;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawEmail?.fileName || "message.eml").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\.eml$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded) {
          await recordEmailEvent("ai.chat.email.validation_failed", "FAILURE", { fileName, code: "CHAT_EML_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_EML_TYPE_INVALID", message: "Upload a valid .eml email message." });
        }
        if (bytes.length > 15 * 1024 * 1024) {
          await recordEmailEvent("ai.chat.email.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_EML_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_EML_TOO_LARGE", message: "An EML email file must be 15 MB or smaller." });
        }
        await recordEmailEvent("ai.chat.email.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordEmailEvent("ai.chat.email.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordEmailEvent("ai.chat.email.extraction_started", "STARTED", { fileName });
        try {
          const extracted = extractEmlMessage(bytes);
          if (totalExtractedChars + extracted.text.length > 100_000) throw Object.assign(new Error("Combined extracted email and document text exceeds the 100,000 character limit."), { code: "CHAT_EML_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extracted.text.length;
          email = { fileName, mimeType: "message/rfc822", text: extracted.text, sizeBytes: bytes.length, metrics: extracted, inputType: "email" };
          await recordEmailEvent("ai.chat.email.extracted", "SUCCESS", { fileName, subjectPresent: Boolean(extracted.subject), attachmentCount: extracted.attachmentCount, extractableAttachmentCount: extracted.attachments.length, mimePartCount: extracted.partCount, expandedBytes: extracted.expandedBytes, extractedCharacters: extracted.extractedCharacters });
        } catch (error) {
          await recordEmailEvent("ai.chat.email.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_EML_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_EML_EXTRACTION_FAILED", message: error?.message || "Unable to extract this email message." });
        }
      }
      const recordMboxEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* MBOX audit must never interrupt Chat AI */ }
      };
      const rawMbox = req.body?.mbox;
      let mbox = null;
      if (rawMbox !== undefined && rawMbox !== null) {
        const match = typeof rawMbox?.dataUrl === "string" ? rawMbox.dataUrl.match(/^data:application\/mbox;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawMbox?.fileName || "mailbox.mbox").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\.(?:mbox|mbx)$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded) {
          await recordMboxEvent("ai.chat.mbox.validation_failed", "FAILURE", { fileName, code: "CHAT_MBOX_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_MBOX_TYPE_INVALID", message: "Upload a valid .mbox or .mbx mailbox archive." });
        }
        if (bytes.length > 15 * 1024 * 1024) {
          await recordMboxEvent("ai.chat.mbox.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_MBOX_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_MBOX_TOO_LARGE", message: "An MBOX archive must be 15 MB or smaller." });
        }
        await recordMboxEvent("ai.chat.mbox.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordMboxEvent("ai.chat.mbox.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordMboxEvent("ai.chat.mbox.extraction_started", "STARTED", { fileName });
        try {
          const extracted = extractMboxArchive(bytes);
          if (totalExtractedChars + extracted.text.length > 100_000) throw Object.assign(new Error("Combined extracted email and document text exceeds the 100,000 character limit."), { code: "CHAT_MBOX_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extracted.text.length;
          mbox = { fileName, mimeType: "application/mbox", text: extracted.text, sizeBytes: bytes.length, metrics: extracted, inputType: "mbox" };
          await recordMboxEvent("ai.chat.mbox.extracted", "SUCCESS", { fileName, messageCount: extracted.messages, availableMessageCount: extracted.availableMessageCount, attachmentCount: extracted.attachmentCount, extractedAttachmentBytes: extracted.extractedAttachmentBytes, extractedCharacters: extracted.extractedCharacters, skippedMessages: extracted.skippedMessages, truncated: extracted.truncated });
        } catch (error) {
          await recordMboxEvent("ai.chat.mbox.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_MBOX_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_MBOX_EXTRACTION_FAILED", message: error?.message || "Unable to extract this MBOX mailbox." });
        }
      }
      const recordOutlookMsgEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* Outlook MSG audit must never interrupt Chat AI */ }
      };
      const rawOutlookMsg = req.body?.outlookMsg;
      let outlookMsg = null;
      if (rawOutlookMsg !== undefined && rawOutlookMsg !== null) {
        const match = typeof rawOutlookMsg?.dataUrl === "string" ? rawOutlookMsg.dataUrl.match(/^data:application\/vnd\.ms-outlook;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawOutlookMsg?.fileName || "outlook-message.msg").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\.msg$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded) {
          await recordOutlookMsgEvent("ai.chat.outlook_msg.validation_failed", "FAILURE", { fileName, code: "CHAT_MSG_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_MSG_TYPE_INVALID", message: "Upload a valid Outlook .msg email file." });
        }
        if (bytes.length > 15 * 1024 * 1024) {
          await recordOutlookMsgEvent("ai.chat.outlook_msg.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_MSG_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_MSG_TOO_LARGE", message: "An Outlook MSG file must be 15 MB or smaller." });
        }
        await recordOutlookMsgEvent("ai.chat.outlook_msg.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordOutlookMsgEvent("ai.chat.outlook_msg.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordOutlookMsgEvent("ai.chat.outlook_msg.extraction_started", "STARTED", { fileName });
        try {
          const extracted = extractOutlookMsg(bytes);
          if (totalExtractedChars + extracted.text.length > 100_000) throw Object.assign(new Error("Combined extracted email and document text exceeds the 100,000 character limit."), { code: "CHAT_MSG_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extracted.text.length;
          outlookMsg = { fileName, mimeType: "application/vnd.ms-outlook", text: extracted.text, sizeBytes: bytes.length, metrics: extracted, inputType: "outlook_msg" };
          await recordOutlookMsgEvent("ai.chat.outlook_msg.extracted", "SUCCESS", { fileName, subjectPresent: Boolean(extracted.subject), recipientCount: extracted.recipientCount, attachmentCount: extracted.attachmentCount, attachmentMetadataBytes: extracted.attachmentMetadataBytes, extractedAttachmentCount: extracted.attachments.length, extractedAttachmentBytes: extracted.extractedAttachmentBytes, extractedCharacters: extracted.extractedCharacters });
        } catch (error) {
          await recordOutlookMsgEvent("ai.chat.outlook_msg.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_MSG_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_MSG_EXTRACTION_FAILED", message: error?.message || "Unable to extract this Outlook MSG email." });
        }
      }
      const recordPstEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: action.endsWith(".received") || action.endsWith(".validated") ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* PST archive audit must never interrupt Chat AI */ }
      };
      const rawPst = req.body?.pst;
      let pst = null;
      if (rawPst !== undefined && rawPst !== null) {
        const match = typeof rawPst?.dataUrl === "string" ? rawPst.dataUrl.match(/^data:application\/vnd\.ms-outlook-pst;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawPst?.fileName || "outlook-mailbox.pst").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\.pst$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded) {
          await recordPstEvent("ai.chat.pst.validation_failed", "FAILURE", { fileName, code: "CHAT_PST_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_PST_TYPE_INVALID", message: "Upload a valid Outlook .pst mailbox archive." });
        }
        if (bytes.length > 20 * 1024 * 1024) {
          await recordPstEvent("ai.chat.pst.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_PST_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_PST_TOO_LARGE", message: "An Outlook PST archive must be 20 MB or smaller." });
        }
        await recordPstEvent("ai.chat.pst.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordPstEvent("ai.chat.pst.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
        await recordPstEvent("ai.chat.pst.extraction_started", "STARTED", { fileName });
        try {
          const extracted = extractOutlookPst(bytes);
          const truncationNote = extracted.truncated ? "\n\n[Mailbox extraction was bounded: up to 50 readable emails, 200 folders and 500 scanned mailbox items. The full PST archive may contain additional content.]": "";
          const extractedText = extracted.truncated ? extracted.text.slice(0, Math.max(0, 100_000 - truncationNote.length)) + truncationNote : extracted.text;
          if (totalExtractedChars + extractedText.length > 100_000) throw Object.assign(new Error("Combined extracted email and document text exceeds the 100,000 character limit."), { code: "CHAT_PST_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extractedText.length;
          pst = { fileName, mimeType: "application/vnd.ms-outlook-pst", text: extractedText, sizeBytes: bytes.length, metrics: extracted, inputType: "pst" };
          await recordPstEvent("ai.chat.pst.extracted", "SUCCESS", { fileName, messageCount: extracted.messageCount, scannedMessages: extracted.scannedMessages, skippedItems: extracted.skippedItems, extractedAttachmentCount: extracted.attachments.length, extractedAttachmentBytes: extracted.extractedAttachmentBytes, extractedCharacters: extracted.extractedTextCharacters, truncated: extracted.truncated });
          for (const [messageIndex, item] of extracted.messages.entries()) await recordPstEvent("ai.chat.pst.message.extracted", "SUCCESS", { fileName, messageIndex: messageIndex + 1, folderDepth: item.folderPath ? item.folderPath.split("/").length : 0, subjectPresent: Boolean(item.subject), attachmentCount: item.attachmentCount, extractedCharacters: item.text.length });
        } catch (error) {
          await recordPstEvent("ai.chat.pst.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_PST_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_PST_EXTRACTION_FAILED", message: error?.message || "Unable to extract this Outlook PST mailbox." });
        }
      }
      const recordSpreadsheetEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({
            actorUserId, actorType: ["ai.chat.spreadsheet.received", "ai.chat.spreadsheet.validated"].includes(action) ? "USER" : "AI",
            module: "AI", action, entityType: "chat_request", outcome, requestId, details,
          });
        } catch { /* spreadsheet audit must never interrupt Chat AI */ }
      };
      const rawSpreadsheets = Array.isArray(req.body?.spreadsheets) ? req.body.spreadsheets : [];
      const spreadsheets = [];
      const MAX_SPREADSHEETS = 5, MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024, MAX_TOTAL_SPREADSHEET_BYTES = 20 * 1024 * 1024, MAX_SPREADSHEET_ROWS = 5000, MAX_SPREADSHEET_COLUMNS = 100;
      if (req.body?.spreadsheets !== undefined && (!Array.isArray(rawSpreadsheets) || rawSpreadsheets.length < 1 || rawSpreadsheets.length > MAX_SPREADSHEETS)) {
        await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { code: "CHAT_SPREADSHEET_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_COUNT_INVALID", message: "Attach between 1 and 5 spreadsheets." });
      }
      let totalSpreadsheetBytes = 0;
      for (let index = 0; index < rawSpreadsheets.length; index += 1) {
        const item = rawSpreadsheets[index];
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(text\/csv|application\/csv|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|application\/vnd\.oasis\.opendocument\.spreadsheet);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `spreadsheet-${index + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, code: "CHAT_SPREADSHEET_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_TYPE_INVALID", message: "Upload CSV or XLSX spreadsheets only." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.toString("base64") !== encoded) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_SPREADSHEET_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_INVALID", message: "Spreadsheet data is malformed." });
        }
        if (bytes.length > MAX_SPREADSHEET_BYTES || (totalSpreadsheetBytes += bytes.length) > MAX_TOTAL_SPREADSHEET_BYTES) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_SPREADSHEET_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_SPREADSHEET_TOO_LARGE", message: "Each spreadsheet must be 10 MB or smaller and all spreadsheets together must be 20 MB or smaller." });
        }
        const isXlsx = mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" && bytes.subarray(0, 2).toString("ascii") === "PK";
        const isOds = mimeType === "application/vnd.oasis.opendocument.spreadsheet" && bytes.subarray(0, 2).toString("ascii") === "PK";
        const isCsv = (mimeType === "text/csv" || mimeType === "application/csv") && !bytes.includes(0);
        if (!(isXlsx || isOds || isCsv)) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_SPREADSHEET_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_SPREADSHEET_SIGNATURE_INVALID", message: "Spreadsheet content does not match its declared file type." });
        }
        await recordSpreadsheetEvent("ai.chat.spreadsheet.received", "SUCCESS", { inputType: "spreadsheet", fileName, mimeType, sizeBytes: bytes.length });
        await recordSpreadsheetEvent("ai.chat.spreadsheet.validated", "SUCCESS", { inputType: "spreadsheet", fileName, mimeType, sizeBytes: bytes.length });
        await recordSpreadsheetEvent("ai.chat.spreadsheet.extraction_started", "STARTED", { fileName, mimeType });
        try {
          let extractedText = "", rowCount = 0, sheetCount = 0, columnCount = 0;
          if (isOds) {
            const parsed = extractOpenDocumentArchive(bytes, "application/vnd.oasis.opendocument.spreadsheet", "ods");
            extractedText = parsed.text;
            rowCount = parsed.rowCount;
            sheetCount = parsed.sheetCount;
            columnCount = parsed.columnCount;
            if (rowCount > MAX_SPREADSHEET_ROWS || columnCount > MAX_SPREADSHEET_COLUMNS) throw Object.assign(new Error("ODS spreadsheet exceeds the 5,000 row or 100 column limit."), { code: "CHAT_SPREADSHEET_DIMENSIONS_TOO_LARGE", statusCode: 413 });
          } else if (isXlsx) {
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.load(bytes);
            sheetCount = workbook.worksheets.length;
            for (const worksheet of workbook.worksheets) {
              extractedText += `\n\n[Sheet: ${worksheet.name}]\n`;
              let sheetRows = 0;
              worksheet.eachRow({ includeEmpty: false }, (row) => {
                sheetRows += 1;
                if (sheetRows > MAX_SPREADSHEET_ROWS || rowCount >= MAX_SPREADSHEET_ROWS) throw Object.assign(new Error("Spreadsheet exceeds the 5,000 row limit."), { code: "CHAT_SPREADSHEET_ROWS_TOO_MANY", statusCode: 413 });
                const values = row.values.slice(1, MAX_SPREADSHEET_COLUMNS + 1).map((value) => {
                  if (value === null || value === undefined) return "";
                  if (typeof value === "object") {
                    if ("text" in value) return String(value.text ?? "");
                    if ("result" in value) return String(value.result ?? "");
                    if ("richText" in value) return value.richText.map((part) => part.text || "").join("");
                    return JSON.stringify(value);
                  }
                  return String(value);
                });
                columnCount = Math.max(columnCount, values.length);
                extractedText += values.join("\t") + "\n";
                rowCount += 1;
                if (extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Extracted spreadsheet text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
              });
            }
          } else {
            const csvText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
            const parser = Readable.from([csvText]).pipe(csvParser({ headers: false, maxRowBytes: 1024 * 1024 }));
            for await (const row of parser) {
              if (rowCount >= MAX_SPREADSHEET_ROWS) throw Object.assign(new Error("Spreadsheet exceeds the 5,000 row limit."), { code: "CHAT_SPREADSHEET_ROWS_TOO_MANY", statusCode: 413 });
              const values = Object.values(row).slice(0, MAX_SPREADSHEET_COLUMNS).map((value) => String(value ?? ""));
              columnCount = Math.max(columnCount, values.length);
              extractedText += values.join("\t") + "\n";
              rowCount += 1;
              if (extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Extracted spreadsheet text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
            }
            sheetCount = 1;
          }
          extractedText = extractedText.trim();
          if (!extractedText || rowCount === 0) throw Object.assign(new Error("No spreadsheet rows were found."), { code: "CHAT_SPREADSHEET_EMPTY" });
          if (totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Combined extracted file text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extractedText.length;
          spreadsheets.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, rowCount, sheetCount, columnCount, inputType: "spreadsheet" });
          await recordSpreadsheetEvent("ai.chat.spreadsheet.extracted", "SUCCESS", { fileName, mimeType, rowCount, sheetCount, columnCount, extractedCharacters: extractedText.length });
        } catch (error) {
          await recordSpreadsheetEvent("ai.chat.spreadsheet.extraction_failed", "FAILURE", { fileName, mimeType, code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_SPREADSHEET_EXTRACTION_FAILED", message: error?.message || "Unable to read this spreadsheet." });
        }
      }
      const recordStructuredDataEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.structured_data.received", "ai.chat.structured_data.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* structured-data logs must never interrupt Chat AI */ }
      };
      const rawStructuredData = Array.isArray(req.body?.structuredData) ? req.body.structuredData : [];
      const structuredData = [];
      const MAX_STRUCTURED_FILES = 5, MAX_STRUCTURED_FILE_BYTES = 5 * 1024 * 1024, MAX_TOTAL_STRUCTURED_BYTES = 10 * 1024 * 1024;
      if (req.body?.structuredData !== undefined && (!Array.isArray(rawStructuredData) || rawStructuredData.length < 1 || rawStructuredData.length > MAX_STRUCTURED_FILES)) {
        await recordStructuredDataEvent("ai.chat.structured_data.validation_failed", "FAILURE", { code: "CHAT_STRUCTURED_DATA_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_STRUCTURED_DATA_COUNT_INVALID", message: "Attach between 1 and 5 JSON or XML files." });
      }
      let totalStructuredDataBytes = 0;
      for (const [index, item] of rawStructuredData.entries()) {
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(application\/json|text\/xml|application\/xml);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `structured-data-${index + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        const extension = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
        if (!match || ![".json", ".xml"].includes(extension)) {
          await recordStructuredDataEvent("ai.chat.structured_data.validation_failed", "FAILURE", { fileName, code: "CHAT_STRUCTURED_DATA_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_STRUCTURED_DATA_TYPE_INVALID", message: "Upload JSON or XML files only." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.toString("base64") !== encoded) {
          await recordStructuredDataEvent("ai.chat.structured_data.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_STRUCTURED_DATA_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_STRUCTURED_DATA_INVALID", message: "Structured data file is malformed." });
        }
        totalStructuredDataBytes += bytes.length;
        if (bytes.length > MAX_STRUCTURED_FILE_BYTES || totalStructuredDataBytes > MAX_TOTAL_STRUCTURED_BYTES) {
          await recordStructuredDataEvent("ai.chat.structured_data.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_STRUCTURED_DATA_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_STRUCTURED_DATA_TOO_LARGE", message: "Each JSON/XML file must be 5 MB or smaller and all structured data files together must be 10 MB or smaller." });
        }
        const isJson = extension === ".json" && mimeType === "application/json";
        const isXml = extension === ".xml" && ["text/xml", "application/xml"].includes(mimeType);
        if (!isJson && !isXml) {
          await recordStructuredDataEvent("ai.chat.structured_data.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_STRUCTURED_DATA_MIME_MISMATCH" });
          return res.status(400).json({ success: false, code: "CHAT_STRUCTURED_DATA_MIME_MISMATCH", message: "The file extension and content type do not match." });
        }
        await recordStructuredDataEvent("ai.chat.structured_data.received", "SUCCESS", { inputType: "structured_data", fileName, extension, mimeType, sizeBytes: bytes.length });
        await recordStructuredDataEvent("ai.chat.structured_data.validated", "SUCCESS", { inputType: "structured_data", fileName, extension, sizeBytes: bytes.length });
        await recordStructuredDataEvent("ai.chat.structured_data.parsing_started", "STARTED", { fileName, format: extension.slice(1) });
        try {
          const sourceText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          if (sourceText.includes("\u0000")) throw Object.assign(new Error("Binary data is not supported."), { code: "CHAT_STRUCTURED_DATA_BINARY" });
          let canonicalText, metrics;
          if (isJson) {
            let parsed;
            try { parsed = JSON.parse(sourceText); } catch { throw Object.assign(new Error("JSON syntax is invalid. Check commas, quotes, brackets and values."), { code: "CHAT_STRUCTURED_JSON_INVALID" }); }
            metrics = inspectStructuredJson(parsed); canonicalText = JSON.stringify(parsed, null, 2);
          } else {
            if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(sourceText)) throw Object.assign(new Error("XML DOCTYPE and ENTITY declarations are not allowed for security."), { code: "CHAT_STRUCTURED_XML_DOCTYPE_FORBIDDEN" });
            metrics = inspectStructuredXml(sourceText); canonicalText = sourceText.trim();
          }
          if (!canonicalText || canonicalText.length > 100_000 || totalExtractedChars + canonicalText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Structured data text exceeds the 100,000 character combined extraction limit."), { code: "CHAT_STRUCTURED_DATA_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += canonicalText.length;
          structuredData.push({ fileName, mimeType, text: canonicalText, sizeBytes: bytes.length, inputType: "structured_data", format: extension.slice(1), metrics });
          await recordStructuredDataEvent("ai.chat.structured_data.parsed", "SUCCESS", { fileName, format: extension.slice(1), ...metrics, extractedCharacters: canonicalText.length });
        } catch (error) {
          await recordStructuredDataEvent("ai.chat.structured_data.parsing_failed", "FAILURE", { fileName, format: extension.slice(1), code: error?.code || "CHAT_STRUCTURED_DATA_PARSE_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_STRUCTURED_DATA_PARSE_FAILED", message: error?.message || "Unable to parse this JSON/XML file." });
        }
      }
      const recordDeveloperEvent = async (action, outcome, details = {}) => {
        try {
          await activityService?.record?.({ actorUserId, actorType: ["ai.chat.developer_project.received", "ai.chat.developer_project.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details });
        } catch { /* developer-project logs must not block Chat AI */ }
      };
      const recordDeveloperFileEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.developer_file.received", "ai.chat.developer_file.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* developer-file logs must not block Chat AI */ }
      };
      const rawDeveloperFiles = Array.isArray(req.body?.developerFiles) ? req.body.developerFiles : [];
      const developerFiles = [];
      const DEVELOPER_FILE_EXTENSIONS = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp", ".hpp", ".cs", ".go", ".rs", ".php", ".rb", ".html", ".css", ".scss", ".vue", ".svelte", ".json", ".xml", ".yaml", ".yml", ".toml", ".ini", ".sql", ".prisma", ".graphql", ".sh", ".bash", ".ps1", ".bat", ".md", ".mdx", ".txt", ".gitignore", ".dockerignore", ".editorconfig", ".npmrc", ".nvmrc", ".properties", ".gradle", ".kt", ".swift", ".dart", ".ipynb"]);
      if (req.body?.developerFiles !== undefined && (!Array.isArray(rawDeveloperFiles) || rawDeveloperFiles.length < 1 || rawDeveloperFiles.length > 50)) {
        await recordDeveloperFileEvent("ai.chat.developer_file.validation_failed", "FAILURE", { code: "CHAT_DEVELOPER_FILE_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_DEVELOPER_FILE_COUNT_INVALID", message: "Attach between 1 and 50 developer files." });
      }
      let totalDeveloperFileBytes = 0;
      for (const [index, item] of rawDeveloperFiles.entries()) {
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:application\/octet-stream;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `source-${index + 1}`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        const rawRelativePath = typeof item?.relativePath === "string" ? item.relativePath.replace(/\\/g, "/") : fileName;
        const safeRelativePath = rawRelativePath.split("/").filter(Boolean).every((part) => part !== "." && part !== ".." && /^[a-zA-Z0-9._@+ -]{1,100}$/.test(part)) && !rawRelativePath.startsWith("/") && !/^[a-zA-Z]:/.test(rawRelativePath) ? rawRelativePath.slice(0, 240) : fileName;
        const lowerName = fileName.toLowerCase();
        const extension = lowerName.startsWith(".") && !lowerName.slice(1).includes(".") ? lowerName : lowerName.includes(".") ? lowerName.slice(lowerName.lastIndexOf(".")) : "";
        const isSecret = /^\.env(?!\.example$|\.sample$|\.template$)/i.test(fileName) || /(^|[-_.])(secret|credential|password|private[-_.]?key)([-_.]|$)/i.test(fileName) || /\.(pem|key|p12|pfx|keystore|jks)$/i.test(fileName);
        if (!match || (!DEVELOPER_FILE_EXTENSIONS.has(extension) && !["dockerfile", "makefile", "procfile", "gemfile", "rakefile", "license"].includes(lowerName)) || isSecret) {
          await recordDeveloperFileEvent("ai.chat.developer_file.validation_failed", "FAILURE", { fileName, code: "CHAT_DEVELOPER_FILE_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DEVELOPER_FILE_TYPE_INVALID", message: "This developer file type is not supported or may contain secrets." });
        }
        const encoded = match[1], bytes = Buffer.from(encoded, "base64");
        totalDeveloperFileBytes += bytes.length;
        if (!bytes.length || bytes.toString("base64") !== encoded || bytes.length > 2 * 1024 * 1024 || totalDeveloperFileBytes > 20 * 1024 * 1024) {
          await recordDeveloperFileEvent("ai.chat.developer_file.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_DEVELOPER_FILE_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_DEVELOPER_FILE_TOO_LARGE", message: "Each developer file must be 2 MB or smaller and all developer files together must be 20 MB or smaller." });
        }
        await recordDeveloperFileEvent("ai.chat.developer_file.received", "SUCCESS", { inputType: "developer_file", fileName, sizeBytes: bytes.length });
        await recordDeveloperFileEvent("ai.chat.developer_file.validated", "SUCCESS", { inputType: "developer_file", fileName, sizeBytes: bytes.length });
        await recordDeveloperFileEvent("ai.chat.developer_file.extraction_started", "STARTED", { fileName });
        try {
          const sourceText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          if (sourceText.includes("\u0000")) throw Object.assign(new Error("Binary files are not supported as developer source."), { code: "CHAT_DEVELOPER_FILE_BINARY" });
          const text = sourceText.slice(0, 80_000);
          if (totalExtractedChars + text.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Combined extracted source text exceeds the 100,000 character limit."), { code: "CHAT_DEVELOPER_FILE_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += text.length;
          developerFiles.push({ fileName: safeRelativePath, mimeType: "application/octet-stream", text, sizeBytes: bytes.length, inputType: "developer_file" });
          await recordDeveloperFileEvent("ai.chat.developer_file.extracted", "SUCCESS", { fileName, extractedCharacters: text.length });
        } catch (error) {
          await recordDeveloperFileEvent("ai.chat.developer_file.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_DEVELOPER_FILE_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_DEVELOPER_FILE_EXTRACTION_FAILED", message: error?.message || "Unable to read this developer file as UTF-8 text." });
        }
      }
      const rawDeveloperProjects = Array.isArray(req.body?.developerProjects) ? req.body.developerProjects : [];
      const developerProjects = [];
      if (req.body?.developerProjects !== undefined && (!Array.isArray(rawDeveloperProjects) || rawDeveloperProjects.length !== 1)) {
        await recordDeveloperEvent("ai.chat.developer_project.validation_failed", "FAILURE", { code: "CHAT_DEVELOPER_PROJECT_COUNT_INVALID" });
        return res.status(400).json({ success: false, code: "CHAT_DEVELOPER_PROJECT_COUNT_INVALID", message: "Attach one project ZIP at a time." });
      }
      let totalDeveloperProjectBytes = 0;
      for (const [index, item] of rawDeveloperProjects.entries()) {
        const match = typeof item?.dataUrl === "string" ? item.dataUrl.match(/^data:(application\/zip|application\/x-tar|application\/gzip);base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(item?.fileName || `developer-project-${index + 1}.zip`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        const lowerName = fileName.toLowerCase();
        const archiveType = lowerName.endsWith(".tar.gz") ? "tar.gz" : lowerName.endsWith(".tgz") ? "tar.gz" : lowerName.endsWith(".tar") ? "tar" : lowerName.endsWith(".zip") ? "zip" : "";
        if (!match || !archiveType) {
          await recordDeveloperEvent("ai.chat.developer_project.validation_failed", "FAILURE", { fileName, code: "CHAT_DEVELOPER_PROJECT_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DEVELOPER_PROJECT_TYPE_INVALID", message: "Upload a ZIP, TAR or TAR.GZ project archive. 7Z is not supported yet." });
        }
        const mimeType = match[1], encoded = match[2], archiveBytes = Buffer.from(encoded, "base64");
        totalDeveloperProjectBytes += archiveBytes.length;
        if (!archiveBytes.length || archiveBytes.toString("base64") !== encoded || archiveBytes.length > 15 * 1024 * 1024 || totalDeveloperProjectBytes > 15 * 1024 * 1024) {
          await recordDeveloperEvent("ai.chat.developer_project.validation_failed", "FAILURE", { fileName, sizeBytes: archiveBytes.length, code: "CHAT_DEVELOPER_PROJECT_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_DEVELOPER_PROJECT_TOO_LARGE", message: "Project archives must be 15 MB or smaller." });
        }
        const validZip = archiveType === "zip" && (archiveBytes.subarray(0, 4).toString("hex") === "504b0304" || archiveBytes.subarray(0, 4).toString("hex") === "504b0506");
        const validTar = archiveType === "tar" && archiveBytes.length >= 512 && archiveBytes.subarray(257, 262).toString("ascii") === "ustar";
        const validGzip = archiveType === "tar.gz" && archiveBytes.subarray(0, 2).toString("hex") === "1f8b";
        if (!(validZip || validTar || validGzip)) {
          await recordDeveloperEvent("ai.chat.developer_project.validation_failed", "FAILURE", { fileName, mimeType, code: "CHAT_DEVELOPER_PROJECT_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_DEVELOPER_PROJECT_SIGNATURE_INVALID", message: "The uploaded file signature does not match ZIP, TAR or TAR.GZ." });
        }
        await recordDeveloperEvent("ai.chat.developer_project.received", "SUCCESS", { inputType: "developer_project_archive", fileName, sizeBytes: archiveBytes.length });
        await recordDeveloperEvent("ai.chat.developer_project.validated", "SUCCESS", { inputType: "developer_project_archive", fileName, sizeBytes: archiveBytes.length });
        await recordDeveloperEvent("ai.chat.developer_project.extraction_started", "STARTED", { fileName });
        try {
          const extracted = archiveType === "zip" ? extractDeveloperProjectZip(archiveBytes) : extractDeveloperProjectTar(archiveBytes, archiveType === "tar.gz");
          if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Combined extracted files exceed the 100,000 character limit."), { code: "CHAT_DEVELOPER_PROJECT_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extracted.text.length;
          developerProjects.push({ fileName, mimeType, text: extracted.text, sizeBytes: archiveBytes.length, includedFiles: extracted.includedFiles, skippedEntries: extracted.skippedEntries, expandedBytes: extracted.expandedBytes, inputType: "developer_project", archiveType });
          await recordDeveloperEvent("ai.chat.developer_project.extracted", "SUCCESS", { fileName, includedFiles: extracted.includedFiles, skippedEntries: extracted.skippedEntries, expandedBytes: extracted.expandedBytes, extractedCharacters: extracted.text.length });
        } catch (error) {
          await recordDeveloperEvent("ai.chat.developer_project.extraction_failed", "FAILURE", { fileName, code: error?.code || "CHAT_DEVELOPER_PROJECT_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_DEVELOPER_PROJECT_EXTRACTION_FAILED", message: error?.message || "Unable to analyze this project ZIP." });
        }
      }
      const rawPresentation = req.body?.presentation;
      let presentation = null;
      const recordPresentationEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.presentation.received", "ai.chat.presentation.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* presentation logs must never interrupt Chat AI */ }
      };
      if (rawPresentation !== undefined && rawPresentation !== null) {
        const match = typeof rawPresentation?.dataUrl === "string" ? rawPresentation.dataUrl.match(/^data:application\/vnd\.openxmlformats-officedocument\.presentationml\.presentation;base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawPresentation?.fileName || "presentation.pptx").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120), encoded = match?.[1] || "", bytes = encoded ? Buffer.from(encoded, "base64") : Buffer.alloc(0);
        if (!match || !/\\.pptx$/i.test(fileName) || !bytes.length || bytes.toString("base64") !== encoded || bytes.subarray(0,2).toString("ascii") !== "PK") {
          await recordPresentationEvent("ai.chat.presentation.validation_failed", "FAILURE", { fileName, code: "CHAT_PRESENTATION_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_PRESENTATION_TYPE_INVALID", message: "Upload a valid PPTX presentation file. Legacy PPT files are not supported yet." });
        }
        if (bytes.length > 15 * 1024 * 1024) {
          await recordPresentationEvent("ai.chat.presentation.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_PRESENTATION_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_PRESENTATION_TOO_LARGE", message: "A presentation must be 15 MB or smaller." });
        }
        presentation = { fileName, mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", bytes, sizeBytes: bytes.length };
        await recordPresentationEvent("ai.chat.presentation.received", "SUCCESS", { inputType: "presentation", fileName, sizeBytes: bytes.length, mimeType: presentation.mimeType });
        await recordPresentationEvent("ai.chat.presentation.validated", "SUCCESS", { inputType: "presentation", fileName, sizeBytes: bytes.length });
      }
      const rawAudio = req.body?.audio;
      let audio = null;
      let audioTranscription = null;
      let audioTranscriptDocument = null;
      const recordAudioEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.audio.received", "ai.chat.audio.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* audio logs must not interrupt Chat AI */ }
      };
      if (rawAudio !== undefined) {
        const match = typeof rawAudio?.dataUrl === "string" ? rawAudio.dataUrl.match(/^data:(audio\/(?:webm|mp4|mpeg|wav|ogg|aac|flac));base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawAudio?.fileName || "voice-recording").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match || typeof mainAIService.transcribeAudio !== "function") {
          await recordAudioEvent("ai.chat.audio.validation_failed", "FAILURE", { fileName, code: "CHAT_AUDIO_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_AUDIO_TYPE_INVALID", message: "Upload a supported audio file: WEBM, MP4, MP3, WAV, OGG, AAC or FLAC." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        const validSignature = mimeType === "audio/webm" ? bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
          : mimeType === "audio/mp4" ? bytes.subarray(4, 8).toString("ascii") === "ftyp"
          : mimeType === "audio/wav" ? bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WAVE"
          : mimeType === "audio/ogg" ? bytes.subarray(0, 4).toString("ascii") === "OggS"
          : mimeType === "audio/flac" ? bytes.subarray(0, 4).toString("ascii") === "fLaC"
          : mimeType === "audio/mpeg" ? bytes.subarray(0, 3).toString("ascii") === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
          : mimeType === "audio/aac" ? bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0 : false;
        if (!bytes.length || bytes.toString("base64") !== encoded || !validSignature) {
          await recordAudioEvent("ai.chat.audio.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_AUDIO_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_AUDIO_SIGNATURE_INVALID", message: "The audio file is invalid or its file content does not match its format." });
        }
        if (bytes.length > 10 * 1024 * 1024) {
          await recordAudioEvent("ai.chat.audio.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_AUDIO_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_AUDIO_TOO_LARGE", message: "An audio file must be 10 MB or smaller." });
        }
        audio = { fileName, mimeType, data: encoded, sizeBytes: bytes.length };
        await recordAudioEvent("ai.chat.audio.received", "SUCCESS", { inputType: "audio", fileName, mimeType, sizeBytes: bytes.length });
        await recordAudioEvent("ai.chat.audio.validated", "SUCCESS", { inputType: "audio", fileName, mimeType, sizeBytes: bytes.length });
      }
      const rawWebsiteUrl = req.body?.websiteUrl;
      let website = null;
      let websiteAnalysisDocument = null;
      const recordWebsiteEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.website.received", "ai.chat.website.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* website logs must not interrupt Chat AI */ }
      };
      if (rawWebsiteUrl !== undefined && rawWebsiteUrl !== null && String(rawWebsiteUrl).trim()) {
        let parsedUrl;
        try { parsedUrl = new URL(String(rawWebsiteUrl).trim()); } catch { parsedUrl = null; }
        const host = parsedUrl?.hostname?.toLowerCase() || "";
        const blockedHost = !host || !host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".test") || host.endsWith(".invalid") || host.endsWith(".lan") || host.endsWith(".home.arpa") || host.endsWith(".onion") || host.endsWith(".corp") || /^\d+(?:\.\d+){3}$/.test(host) || host.includes(":");
        if (!parsedUrl || parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || parsedUrl.port || blockedHost || parsedUrl.toString().length > 2048) {
          await recordWebsiteEvent("ai.chat.website.validation_failed", "FAILURE", { code: "CHAT_WEBSITE_URL_INVALID", host: host || null });
          return res.status(400).json({ success: false, code: "CHAT_WEBSITE_URL_INVALID", message: "Enter a valid public HTTPS website URL (maximum 2048 characters). Private or local addresses are not supported." });
        }
        website = { url: parsedUrl.toString(), displayUrl: parsedUrl.origin + parsedUrl.pathname, host };
        await recordWebsiteEvent("ai.chat.website.received", "SUCCESS", { inputType: "website_url", host });
        await recordWebsiteEvent("ai.chat.website.validated", "SUCCESS", { inputType: "website_url", host });
      }
      const rawVideo = req.body?.video;
      let video = null;
      let videoAnalysisDocument = null;
      const recordVideoEvent = async (action, outcome, details = {}) => {
        try { await activityService?.record?.({ actorUserId, actorType: ["ai.chat.video.received", "ai.chat.video.validated"].includes(action) ? "USER" : "AI", module: "AI", action, entityType: "chat_request", outcome, requestId, details }); }
        catch { /* video logs must not interrupt Chat AI */ }
      };
      if (rawVideo !== undefined) {
        const match = typeof rawVideo?.dataUrl === "string" ? rawVideo.dataUrl.match(/^data:(video\/(?:mp4|webm|quicktime|x-msvideo|x-matroska));base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        const fileName = String(rawVideo?.fileName || "video").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
        if (!match || typeof mainAIService.analyzeVideo !== "function") {
          await recordVideoEvent("ai.chat.video.validation_failed", "FAILURE", { fileName, code: "CHAT_VIDEO_TYPE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_VIDEO_TYPE_INVALID", message: "Upload a supported MP4, WEBM, MOV, AVI or MKV video." });
        }
        const mimeType = match[1], encoded = match[2], bytes = Buffer.from(encoded, "base64");
        const signature = (() => {
          if (mimeType === "video/mp4" || mimeType === "video/quicktime") {
            return bytes.subarray(4, 8).toString("ascii") === "ftyp";
          }
          if (mimeType === "video/webm" || mimeType === "video/x-matroska") {
            return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
          }
          if (mimeType === "video/x-msvideo") {
            return bytes.subarray(0, 4).toString("ascii") === "RIFF"
              && bytes.subarray(8, 12).toString("ascii") === "AVI ";
          }
          return false;
        })();
        if (!bytes.length || bytes.toString("base64") !== encoded || !signature) {
          await recordVideoEvent("ai.chat.video.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_VIDEO_SIGNATURE_INVALID" });
          return res.status(400).json({ success: false, code: "CHAT_VIDEO_SIGNATURE_INVALID", message: "Video content does not match its declared file type." });
        }
        if (bytes.length > 10 * 1024 * 1024) {
          await recordVideoEvent("ai.chat.video.validation_failed", "FAILURE", { fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_VIDEO_TOO_LARGE" });
          return res.status(413).json({ success: false, code: "CHAT_VIDEO_TOO_LARGE", message: "A video must be 10 MB or smaller." });
        }
        video = { fileName, mimeType, data: encoded, sizeBytes: bytes.length };
        await recordVideoEvent("ai.chat.video.received", "SUCCESS", { inputType: "video", fileName, mimeType, sizeBytes: bytes.length });
        await recordVideoEvent("ai.chat.video.validated", "SUCCESS", { inputType: "video", fileName, mimeType, sizeBytes: bytes.length });
      }
      if (pst) documents.push({ fileName: pst.fileName, mimeType: pst.mimeType, text: pst.text, inputType: "pst" });
      if (mbox) documents.push({ fileName: mbox.fileName, mimeType: mbox.mimeType, text: mbox.text, inputType: "mbox" });
      const emailAttachmentDocuments = [], emailAttachmentImages = [], emailAttachmentRecords = [];
      let emailAttachmentImageBytes = 0, emailAttachmentTextCharacters = 0;
      const maxEmailAttachmentDocuments = Math.max(0, 22 - documents.length - htmlDocuments.length - Number(Boolean(ebook)) - Number(Boolean(mhtml)) - Number(Boolean(email)) - Number(Boolean(outlookMsg)) - spreadsheets.length - structuredData.length - Number(Boolean(presentation)) - developerProjects.length - developerFiles.length - Number(Boolean(audio)) - Number(Boolean(video)) - Number(Boolean(website)));
      const emailAttachmentInputs = [
        ...(email?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "email" })),
        ...(outlookMsg?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "outlook_msg" })),
        ...(pst?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "pst" })),
        ...(mbox?.metrics?.attachments || []).map((item) => ({ ...item, sourceType: "mbox" })),
      ].slice(0, 10);
      const recordEmailAttachmentEvent = async (sourceType, action, outcome, details = {}) => {
        const prefix = sourceType === "outlook_msg" ? "ai.chat.outlook_msg.attachment." : sourceType === "pst" ? "ai.chat.pst.attachment." : sourceType === "mbox" ? "ai.chat.mbox.attachment." : "ai.chat.email.attachment.";
        const writer = sourceType === "outlook_msg" ? recordOutlookMsgEvent : sourceType === "pst" ? recordPstEvent : sourceType === "mbox" ? recordMboxEvent : recordEmailEvent;
        await writer(prefix + action, outcome, details);
      };
      for (const [index, attachment] of emailAttachmentInputs.entries()) {
        const sourceType = attachment.sourceType, fileName = String(attachment.fileName || "email-attachment").slice(0, 120);
        const details = { attachmentIndex: index + 1, fileName, mimeType: attachment.mimeType || "application/octet-stream", sizeBytes: attachment.bytes?.length || 0 };
        await recordEmailAttachmentEvent(sourceType, "received", "SUCCESS", details);
        await recordEmailAttachmentEvent(sourceType, "validated", "SUCCESS", details);
        await recordEmailAttachmentEvent(sourceType, "extraction_started", "STARTED", details);
        const extracted = await extractEmailAttachmentContent(attachment);
        if (extracted.status === "image") {
          if (emailAttachmentImages.length >= 10 || emailAttachmentImageBytes + extracted.sizeBytes > 15 * 1024 * 1024) {
            await recordEmailAttachmentEvent(sourceType, "extraction_skipped", "FAILURE", { ...details, code: "EMAIL_ATTACHMENT_IMAGE_LIMIT" });
            continue;
          }
          emailAttachmentImages.push({ ...extracted, sourceType });
          emailAttachmentRecords.push({ sourceType, fileName, kind: "image", sizeBytes: extracted.sizeBytes });
          await recordEmailAttachmentEvent(sourceType, "extracted", "SUCCESS", { ...details, extractedType: "image", extractedBytes: extracted.sizeBytes });
        } else if (extracted.status === "document") {
          if (totalExtractedChars + emailAttachmentTextCharacters + extracted.text.length > 100_000 || emailAttachmentDocuments.length >= maxEmailAttachmentDocuments) {
            await recordEmailAttachmentEvent(sourceType, "extraction_skipped", "FAILURE", { ...details, code: "EMAIL_ATTACHMENT_TEXT_LIMIT" });
            continue;
          }
          emailAttachmentTextCharacters += extracted.text.length;
          emailAttachmentDocuments.push({ fileName: extracted.fileName, mimeType: extracted.mimeType, text: extracted.text, sizeBytes: extracted.sizeBytes, inputType: "email_attachment", sourceType, metadata: extracted.metadata });
          emailAttachmentRecords.push({ sourceType, fileName, kind: "document", extractedCharacters: extracted.text.length });
          await recordEmailAttachmentEvent(sourceType, "extracted", "SUCCESS", { ...details, extractedType: "document", extractedCharacters: extracted.text.length });
        } else if (extracted.status === "failed") {
          await recordEmailAttachmentEvent(sourceType, "extraction_failed", "FAILURE", { ...details, code: extracted.reason || "EMAIL_ATTACHMENT_EXTRACTION_FAILED" });
        } else {
          await recordEmailAttachmentEvent(sourceType, "extraction_skipped", "FAILURE", { ...details, code: extracted.reason || "EMAIL_ATTACHMENT_UNSUPPORTED" });
        }
      }
      const rawImages = Array.isArray(req.body?.images) ? req.body.images : req.body?.image ? [req.body.image] : [];
      const hasImageInput = req.body?.images !== undefined || req.body?.image !== undefined;
      const images = [];
      const MAX_IMAGES = 20, MAX_IMAGE_BYTES = 5 * 1024 * 1024, MAX_TOTAL_IMAGE_BYTES = 40 * 1024 * 1024;
      if (hasImageInput && (!Array.isArray(rawImages) || rawImages.length < 1 || rawImages.length > MAX_IMAGES)) {
        await recordImageValidationFailure("CHAT_IMAGE_COUNT_INVALID");
        return res.status(400).json({ success: false, code: "CHAT_IMAGE_COUNT_INVALID", message: "Attach between 1 and 20 images." });
      }
      let totalImageBytes = 0;
      for (let index = 0; index < rawImages.length; index += 1) {
        const imageInput = rawImages[index];
        const match = typeof imageInput?.dataUrl === "string" ? imageInput.dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/) : null;
        if (!match) { await recordImageValidationFailure("CHAT_IMAGE_INVALID"); return res.status(400).json({ success: false, code: "CHAT_IMAGE_INVALID", message: "Upload valid JPEG, PNG, WEBP or GIF images." }); }
        const imageBytes = Buffer.from(match[2], "base64");
        if (!imageBytes.length || imageBytes.toString("base64") !== match[2]) { await recordImageValidationFailure("CHAT_IMAGE_INVALID", match[1]); return res.status(400).json({ success: false, code: "CHAT_IMAGE_INVALID", message: "Image data is malformed." }); }
        if (imageBytes.length > MAX_IMAGE_BYTES) { await recordImageValidationFailure("CHAT_IMAGE_TOO_LARGE", match[1]); return res.status(413).json({ success: false, code: "CHAT_IMAGE_TOO_LARGE", message: "Each image must be 5 MB or smaller." }); }
        totalImageBytes += imageBytes.length;
        if (totalImageBytes > MAX_TOTAL_IMAGE_BYTES || totalImageBytes + totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) + (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) + (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes + totalStructuredDataBytes + (presentation?.sizeBytes || 0) + totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) + (video?.sizeBytes || 0) > 40 * 1024 * 1024) { await recordImageValidationFailure("CHAT_IMAGES_TOTAL_TOO_LARGE", match[1]); return res.status(413).json({ success: false, code: "CHAT_IMAGES_TOTAL_TOO_LARGE", message: "All attached files together must be 40 MB or smaller." }); }
        const signatureMatches = match[1] === "image/jpeg" ? imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff
          : match[1] === "image/png" ? imageBytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))
          : match[1] === "image/gif" ? ["GIF87a","GIF89a"].includes(imageBytes.subarray(0,6).toString("ascii"))
          : imageBytes.subarray(0,4).toString("ascii")==="RIFF" && imageBytes.subarray(8,12).toString("ascii")==="WEBP";
        if (!signatureMatches) { await recordImageValidationFailure("CHAT_IMAGE_TYPE_MISMATCH", match[1]); return res.status(400).json({ success: false, code: "CHAT_IMAGE_TYPE_MISMATCH", message: "Image content does not match its declared file type." }); }
        images.push({ mimeType: match[1], data: match[2], fileName: String(imageInput.fileName || `image-${index+1}`).replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120), sizeBytes: imageBytes.length });
      }
      for (const attachmentImage of emailAttachmentImages) {
        if (images.length >= MAX_IMAGES || totalImageBytes + attachmentImage.sizeBytes > MAX_TOTAL_IMAGE_BYTES) {
          await recordEmailAttachmentEvent(attachmentImage.sourceType, "analysis_skipped", "FAILURE", { fileName: attachmentImage.fileName, code: "EMAIL_ATTACHMENT_IMAGE_LIMIT" });
          continue;
        }
        images.push({ mimeType: attachmentImage.mimeType, data: attachmentImage.data, fileName: attachmentImage.fileName, sizeBytes: attachmentImage.sizeBytes, source: "email_attachment", emailSourceType: attachmentImage.sourceType });
        totalImageBytes += attachmentImage.sizeBytes;
        emailAttachmentImageBytes += attachmentImage.sizeBytes;
      }
      documents.push(...emailAttachmentDocuments);
      totalExtractedChars += emailAttachmentTextCharacters;
      const combinedAttachmentBytes = totalImageBytes - emailAttachmentImageBytes + totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) + (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) + (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes + totalStructuredDataBytes + (presentation?.sizeBytes || 0) + totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) + (video?.sizeBytes || 0);
      if (combinedAttachmentBytes > 40 * 1024 * 1024) {
        if (htmlDocuments.length) for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.validation_failed", "FAILURE", { fileName: item.fileName, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", totalAttachmentBytes: combinedAttachmentBytes });
        return res.status(413).json({ success: false, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", message: "All attached files together must be 40 MB or smaller." });
      }
      if ((!message && images.length === 0 && documents.length === 0 && htmlDocuments.length === 0 && !ebook && !mhtml && !email && !outlookMsg && !pst && !mbox && spreadsheets.length === 0 && structuredData.length === 0 && !presentation && developerProjects.length === 0 && developerFiles.length === 0 && !audio && !video && !website) || message.length > 4000) {
        return res.status(400).json({ success: false, code: "CHAT_MESSAGE_INVALID", message: "Enter a message or attach an image, document, HTML web document, EPUB eBook, MHTML web archive, EML/Outlook MSG email or PST mailbox, spreadsheet, JSON/XML file, PPTX presentation, audio, video, website URL or developer project ZIP. Messages must not exceed 4000 characters." });
      }
      const responseLanguage = req.body?.responseLanguage ?? "auto";
      if (!["auto", "en", "mr", "hi"].includes(responseLanguage)) {
        return res.status(400).json({ success: false, code: "CHAT_LANGUAGE_INVALID", message: "Supported response languages are auto, en, mr and hi." });
      }
      if (req.body?.conversationId !== undefined && req.body?.conversationId !== null) {
        const conversationId = Number(req.body.conversationId);
        if (!Number.isSafeInteger(conversationId) || conversationId < 1) {
          return res.status(400).json({ success: false, code: "CONVERSATION_ID_INVALID", message: "Invalid conversation ID." });
        }
      }
      const progressId = String(req.body?.progressId || "");
      const canReportProgress = progressService && /^[0-9a-f-]{36}$/i.test(progressId);
      const audit = async (action, outcome, details = {}) => {
        if (!activityService?.record) return;
        try {
          await activityService.record({
            actorUserId,
            actorType: ["ai.chat.prompt.submitted", "ai.chat.profile.selected", "ai.chat.image.received", "ai.chat.image.validated"].includes(action) ? "USER" : "AI",
            module: "AI",
            action,
            entityType: "chat_request",
            entityId: req.body?.conversationId ?? null,
            outcome,
            requestId,
            durationMs: details.durationMs ?? null,
            details,
          });
        } catch { /* audit must not affect Chat AI response */ }
      };
      if (totalImageBytes - emailAttachmentImageBytes + totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) + (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) + (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes + totalStructuredDataBytes + (presentation?.sizeBytes || 0) + totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) + (video?.sizeBytes || 0) > 40 * 1024 * 1024) {
        if (audio) await recordAudioEvent("ai.chat.audio.validation_failed", "FAILURE", { fileName: audio.fileName, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE" });
        if (video) await recordVideoEvent("ai.chat.video.validation_failed", "FAILURE", { fileName: video.fileName, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE" });
        return res.status(413).json({ success: false, code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", message: "All attached files together must be 40 MB or smaller." });
      }
      if (presentation) {
        await recordPresentationEvent("ai.chat.presentation.extraction_started", "STARTED", { fileName: presentation.fileName, sizeBytes: presentation.sizeBytes });
        try {
          const extracted = extractPresentationPptx(presentation.bytes);
          if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Combined extracted file text exceeds the 100,000 character limit."), { code: "CHAT_PRESENTATION_TEXT_TOO_LARGE", statusCode: 413 });
          totalExtractedChars += extracted.text.length; presentation.text = extracted.text; presentation.metrics = extracted;
          const availableImageSlots = Math.max(0, MAX_IMAGES - images.length);
          const acceptedPresentationImages = extracted.images.slice(0, availableImageSlots);
          const omittedPresentationImages = extracted.images.length - acceptedPresentationImages.length;
          for (const [imageIndex, embeddedImage] of acceptedPresentationImages.entries()) {
            if (embeddedImage.sizeBytes > MAX_IMAGE_BYTES || totalImageBytes + embeddedImage.sizeBytes > MAX_TOTAL_IMAGE_BYTES) { extracted.skippedImageCount += 1; continue; }
            totalImageBytes += embeddedImage.sizeBytes;
            images.push({ ...embeddedImage, source: "presentation", slideImageIndex: imageIndex + 1 });
            await recordPresentationEvent("ai.chat.presentation.image_extracted", "SUCCESS", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: embeddedImage.slideNumber, altText: embeddedImage.altText || null, imageFileName: embeddedImage.fileName, mimeType: embeddedImage.mimeType, sizeBytes: embeddedImage.sizeBytes });
          }
          extracted.skippedImageCount += omittedPresentationImages;
          const presentationImageManifest = images.filter((item) => item.source === "presentation").map((item, index) => `Slide ${item.slideNumber}: embedded image ${index + 1}${item.altText ? ` (description: ${item.altText})` : ""}.`).join("\n");
          if (presentationImageManifest) {
            const manifestSection = `\n\n===== SLIDE IMAGE REFERENCES =====\n${presentationImageManifest}`;
            if (presentation.text.length + manifestSection.length > 100_000) throw Object.assign(new Error("Presentation text and image references exceed the 100,000 character limit."), { code: "CHAT_PRESENTATION_TEXT_TOO_LARGE", statusCode: 413 });
            presentation.text += manifestSection;
          }
          if (totalImageBytes + totalDocumentBytes + totalHtmlDocumentBytes + (ebook?.sizeBytes || 0) + (mhtml?.sizeBytes || 0) + (email?.sizeBytes || 0) + (outlookMsg?.sizeBytes || 0) + (pst?.sizeBytes || 0) + (mbox?.sizeBytes || 0) + totalSpreadsheetBytes + totalStructuredDataBytes + presentation.sizeBytes + totalDeveloperProjectBytes + totalDeveloperFileBytes + (audio?.sizeBytes || 0) + (video?.sizeBytes || 0) > 40 * 1024 * 1024) throw Object.assign(new Error("PPTX images and all other attachments together exceed the 40 MB limit."), { code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", statusCode: 413 });
          presentation.metrics = { ...extracted, extractedImageCount: images.filter((item) => item.source === "presentation").length };
          await recordPresentationEvent("ai.chat.presentation.extracted", "SUCCESS", { fileName: presentation.fileName, slideCount: extracted.slideCount, notesCount: extracted.notesCount, mediaCount: extracted.mediaCount, extractedImageCount: images.filter((item) => item.source === "presentation").length, skippedImageCount: extracted.skippedImageCount, extractedImageBytes: extracted.extractedImageBytes, expandedBytes: extracted.expandedBytes, extractedCharacters: extracted.extractedCharacters });
        } catch (error) {
          await recordPresentationEvent("ai.chat.presentation.extraction_failed", "FAILURE", { fileName: presentation.fileName, code: error?.code || "CHAT_PRESENTATION_EXTRACTION_FAILED" });
          return res.status(Number(error?.statusCode) === 413 ? 413 : 400).json({ success: false, code: error?.code || "CHAT_PRESENTATION_EXTRACTION_FAILED", message: error?.message || "Unable to read this presentation." });
        }
      }
      let aiResponseGenerated = false;
      const requestStartedAt = Date.now();
      try {
        if (website) {
          await recordWebsiteEvent("ai.chat.website.retrieval_started", "STARTED", { host: website.host });
          try {
            const result = await mainAIService.analyzeWebsite({ url: website.url, question: message, responseLanguage });
            websiteAnalysisDocument = { fileName: website.host, mimeType: "text/plain", text: result.analysis, inputType: "website_analysis" };
            await recordWebsiteEvent("ai.chat.website.retrieval_completed", "SUCCESS", { host: website.host, extractedCharacters: result.analysis.length, provider: result.provider, model: result.model, durationMs: Date.now() - requestStartedAt });
          } catch (error) {
            await recordWebsiteEvent("ai.chat.website.retrieval_failed", "FAILURE", { host: website.host, code: error?.code || "AI_WEBSITE_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
            throw error;
          }
        }
        if (video) {
          await recordVideoEvent("ai.chat.video.analysis_started", "STARTED", { fileName: video.fileName, mimeType: video.mimeType, sizeBytes: video.sizeBytes });
          try {
            const analysis = await mainAIService.analyzeVideo({ data: video.data, mimeType: video.mimeType, responseLanguage });
            videoAnalysisDocument = { fileName: video.fileName, mimeType: "text/plain", text: analysis.analysis, inputType: "video_analysis" };
            await recordVideoEvent("ai.chat.video.analysis_extracted", "SUCCESS", { fileName: video.fileName, analysisCharacters: analysis.analysis.length, provider: analysis.provider, model: analysis.model, durationMs: Date.now() - requestStartedAt });
          } catch (error) {
            await recordVideoEvent("ai.chat.video.analysis_failed", "FAILURE", { fileName: video.fileName, code: error?.code || "AI_VIDEO_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
            throw error;
          }
        }
        if (audio) {
          await recordAudioEvent("ai.chat.audio.transcription_started", "STARTED", { fileName: audio.fileName, mimeType: audio.mimeType, sizeBytes: audio.sizeBytes });
          try {
            const transcription = await mainAIService.transcribeAudio({ data: audio.data, mimeType: audio.mimeType, responseLanguage });
            audioTranscription = transcription.transcript;
            audioTranscriptDocument = { fileName: audio.fileName, mimeType: "text/plain", text: audioTranscription, inputType: "audio_transcript" };
            await recordAudioEvent("ai.chat.audio.transcription_completed", "SUCCESS", { fileName: audio.fileName, transcriptCharacters: audioTranscription.length, provider: transcription.provider, model: transcription.model, durationMs: Date.now() - requestStartedAt });
          } catch (error) {
            await recordAudioEvent("ai.chat.audio.transcription_failed", "FAILURE", { fileName: audio.fileName, code: error?.code || "AI_AUDIO_TRANSCRIPTION_FAILED", durationMs: Date.now() - requestStartedAt });
            throw error;
          }
        }
        await audit("ai.chat.prompt.submitted", "SUCCESS", {
          prompt: audio ? "[Audio attached; transcription omitted from activity log]" : message || (images.length ? "[Images attached]" : documents.length ? "[Documents attached]" : htmlDocuments.length ? "[HTML documents attached]" : ebook ? "[EPUB eBook attached]" : mhtml ? "[MHTML web archive attached]" : email || outlookMsg || mbox ? "[Email mailbox attached; message bodies omitted from activity log]" : spreadsheets.length ? "[Spreadsheets attached]" : structuredData.length ? "[Structured data attached]" : presentation ? "[Presentation attached]" : developerProjects.length ? "[Developer project attached]" : developerFiles.length ? "[Developer source files attached]" : ""),
          responseLanguage,
          conversationId: req.body?.conversationId ?? null,
        });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.received", "SUCCESS", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes, source: imageItem.source || "user", emailSourceType: imageItem.emailSourceType || null });
          await audit("ai.chat.image.validated", "SUCCESS", { inputType: "image", imageIndex: index + 1, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes, maxSizeBytes: MAX_IMAGE_BYTES });
        }
        let effectiveProfileId = req.body?.profileId ?? null;
        let conversationMessages = req.body?.conversationMessages ?? [];
        if (chatDataService && req.body?.conversationId) {
          const storedConversation = await chatDataService.getConversation(req.auth.userId, req.body.conversationId);
          const storedProfileId = storedConversation.conversation?.profile_id ?? null;
          if (req.body?.profileId !== undefined && (req.body.profileId ? Number(req.body.profileId) : null) !== storedProfileId) {
            return res.status(409).json({
              success: false,
              code: "CONVERSATION_PROFILE_MISMATCH",
              message: "This conversation is linked to a different AI Profile. Start a new conversation to change profiles.",
            });
          }
          effectiveProfileId = storedProfileId;
          // Prefer server-owned history over client-supplied context. Bound both
          // turn count and message size before sending context to a model provider.
          conversationMessages = storedConversation.messages
            .filter((item) => item?.role === "user" || item?.role === "assistant")
            .filter((item) => typeof item?.content === "string" && item.content.trim())
            .slice(-20)
            .map((item) => ({ role: item.role, content: item.content.slice(-8000) }));
        }
        const selectedProfile = chatDataService && effectiveProfileId
          ? await chatDataService.getProfile(req.auth?.userId, effectiveProfileId)
          : null;
        if (selectedProfile) await audit("ai.chat.profile.selected", "SUCCESS", {
          profileId: selectedProfile.id,
          provider: selectedProfile.provider_slug || null,
          model: selectedProfile.model || null,
        });
        if (canReportProgress) await progressService.update(progressId, { progress: 3, stage: "Preparing request", status: "running", ownerUserId: req.auth?.userId });
        for (const document of documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType))) await audit("ai.chat.document.analysis_started", "STARTED", { inputType: "document", fileName: document.fileName, extractedCharacters: document.text.length });
        for (const item of emailAttachmentRecords) await recordEmailAttachmentEvent(item.sourceType, "analysis_started", "STARTED", { fileName: item.fileName, extractedType: item.kind, extractedCharacters: item.extractedCharacters || null });
        if (pst) await recordPstEvent("ai.chat.pst.analysis_started", "STARTED", { fileName: pst.fileName, messageCount: pst.metrics.messageCount, extractedCharacters: pst.metrics.extractedTextCharacters });
        if (mbox) await recordMboxEvent("ai.chat.mbox.analysis_started", "STARTED", { fileName: mbox.fileName, messageCount: mbox.metrics.messages, extractedCharacters: mbox.metrics.extractedCharacters });
        for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_started", "STARTED", { inputType: "spreadsheet", fileName: spreadsheet.fileName, rowCount: spreadsheet.rowCount, sheetCount: spreadsheet.sheetCount, extractedCharacters: spreadsheet.text.length });
        for (const item of structuredData) await recordStructuredDataEvent("ai.chat.structured_data.analysis_started", "STARTED", { fileName: item.fileName, format: item.format, extractedCharacters: item.text.length, ...item.metrics });
        if (presentation) { await recordPresentationEvent("ai.chat.presentation.analysis_started", "STARTED", { fileName: presentation.fileName, slideCount: presentation.metrics.slideCount, extractedCharacters: presentation.text.length, extractedImageCount: presentation.metrics.extractedImageCount, skippedImageCount: presentation.metrics.skippedImageCount }); for (const [imageIndex, imageItem] of images.filter((item) => item.source === "presentation").entries()) await recordPresentationEvent("ai.chat.presentation.image_analysis_started", "STARTED", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: imageItem.slideNumber, altText: imageItem.altText || null, imageFileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes }); }
        for (const project of developerProjects) await audit("ai.chat.developer_project.analysis_started", "STARTED", { inputType: "developer_project_archive", fileName: project.fileName, includedFiles: project.includedFiles, skippedEntries: project.skippedEntries, extractedCharacters: project.text.length });
        for (const file of developerFiles) await audit("ai.chat.developer_file.analysis_started", "STARTED", { inputType: "developer_file", fileName: file.fileName, extractedCharacters: file.text.length });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_started", "STARTED", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, mimeType: imageItem.mimeType, sizeBytes: imageItem.sizeBytes });
        }
        if (audio) await recordAudioEvent("ai.chat.audio.analysis_started", "STARTED", { fileName: audio.fileName, transcriptCharacters: audioTranscription?.length || 0 });
        if (video) await recordVideoEvent("ai.chat.video.claude_analysis_started", "STARTED", { fileName: video.fileName, extractedCharacters: videoAnalysisDocument?.text.length || 0 });
        if (website) await recordWebsiteEvent("ai.chat.website.claude_analysis_started", "STARTED", { host: website.host, extractedCharacters: websiteAnalysisDocument?.text.length || 0 });
        for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.analysis_started", "STARTED", { fileName: item.fileName, extractedCharacters: item.text.length });
        if (ebook) await recordEbookEvent("ai.chat.ebook.analysis_started", "STARTED", { fileName: ebook.fileName, chapterCount: ebook.metrics.chapterCount, extractedCharacters: ebook.text.length });
        if (mhtml) await recordMhtmlEvent("ai.chat.mhtml.analysis_started", "STARTED", { fileName: mhtml.fileName, htmlPartCount: mhtml.metrics.htmlPartCount, extractedCharacters: mhtml.text.length });
        if (email) await recordEmailEvent("ai.chat.email.analysis_started", "STARTED", { fileName: email.fileName, attachmentCount: email.metrics.attachmentCount, extractedCharacters: email.text.length });
        if (outlookMsg) await recordOutlookMsgEvent("ai.chat.outlook_msg.analysis_started", "STARTED", { fileName: outlookMsg.fileName, attachmentCount: outlookMsg.metrics.attachmentCount, extractedCharacters: outlookMsg.text.length });
        const persistedUserMessageContent = `${message}${images.length ? `${message || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Images attached: ${images.map((item) => item.fileName).join(", ")}]` : ""}${documents.some((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType)) ? `${message || images.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Documents attached: ${documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType)).map((item) => item.fileName).join(", ")}]` : ""}${htmlDocuments.length ? `${message || images.length || documents.length || ebook || mhtml || email || spreadsheets.length ? "\n" : ""}[HTML documents attached: ${htmlDocuments.map((item) => item.fileName).join(", ")}]` : ""}${ebook ? `${message || images.length || documents.length || htmlDocuments.length ? "\n" : ""}[eBook attached: ${ebook.fileName}]` : ""}${mhtml ? `${message || images.length || documents.length || htmlDocuments.length || ebook ? "\n" : ""}[MHTML web archive attached: ${mhtml.fileName}]` : ""}${email ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email ? "\n" : ""}[Email attached: ${email.fileName}]` : ""}${outlookMsg ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg ? "\n" : ""}[Outlook MSG attached: ${outlookMsg.fileName}]` : ""}${pst ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg ? "\n" : ""}[Outlook PST mailbox attached: ${pst.fileName} · ${pst.metrics.messageCount} emails extracted]` : ""}${mbox ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || pst ? "\n" : ""}[MBOX mailbox attached: ${mbox.fileName} · ${mbox.metrics.messages} emails extracted]` : ""}${spreadsheets.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email ? "\n" : ""}[Spreadsheets attached: ${spreadsheets.map((item) => item.fileName).join(", ")}]` : ""}${structuredData.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Structured data attached: ${structuredData.map((item) => item.fileName).join(", ")}]` : ""}${presentation ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length || structuredData.length ? "\n" : ""}[Presentation attached: ${presentation.fileName}]` : ""}${developerProjects.length ? `${message || images.length || documents.length || spreadsheets.length ? "\n" : ""}[Developer project attached: ${developerProjects.map((item) => item.fileName).join(", ")}]` : ""}${developerFiles.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length || developerProjects.length ? "\n" : ""}[Developer source files attached: ${developerFiles.map((item) => item.fileName).join(", ")}]` : ""}${audio ? `${message || images.length || documents.length || spreadsheets.length || developerProjects.length || developerFiles.length ? "\n" : ""}[Audio attached: ${audio.fileName}]` : ""}${video ? `${message || images.length || documents.length || spreadsheets.length || developerProjects.length || developerFiles.length || audio ? "\n" : ""}[Video attached: ${video.fileName}]` : ""}${website ? `${message || images.length || documents.length || spreadsheets.length || developerProjects.length || developerFiles.length || audio || video ? "\n" : ""}[Website analyzed: ${website.displayUrl}]` : ""}${emailAttachmentRecords.length ? `${message || images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || spreadsheets.length ? "\n" : ""}[Email attachments analyzed: ${emailAttachmentRecords.map((item) => item.fileName).join(", ")}]` : ""}`;
        const data = (images.length || documents.length || htmlDocuments.length || ebook || mhtml || email || outlookMsg || mbox || spreadsheets.length || structuredData.length || presentation || developerProjects.length || developerFiles.length || audio || video || website)
          ? await mainAIService.generate({
            message,
            images,
            documents: [...documents, ...htmlDocuments, ...(ebook ? [ebook] : []), ...(mhtml ? [mhtml] : []), ...(email ? [email] : []), ...(outlookMsg ? [outlookMsg] : []), ...spreadsheets, ...structuredData, ...(presentation ? [{ fileName: presentation.fileName, mimeType: "text/plain", text: presentation.text || "No readable slide text was extracted. Analyze the embedded presentation images as visual slide content.", inputType: "presentation" }] : []), ...developerProjects, ...developerFiles, ...(audioTranscriptDocument ? [audioTranscriptDocument] : []), ...(videoAnalysisDocument ? [videoAnalysisDocument] : []), ...(websiteAnalysisDocument ? [websiteAnalysisDocument] : [])],
            conversationMessages,
            responseLanguage,
            maxOutputTokens: req.body?.maxOutputTokens,
            thinkingLevel: req.body?.thinkingLevel,
            mode: "main",
            onProgress: canReportProgress ? (update) => progressService.update(progressId, update) : undefined,
            chatAIActivity: true,
            actorUserId,
            requestId,
          })
          : chatAIUtilityService
          ? (await chatAIUtilityService.execute({
            scope: AI_UTILITY_SCOPES.CHAT,
            utilityKey: "intent-understanding",
            actor: req.auth,
            input: message,
            conversationMessages,
            responseLanguage,
            onProgress: canReportProgress ? (update) => progressService.update(progressId, { ...update, ownerUserId: req.auth?.userId }) : undefined,
            profileInstructions: selectedProfile?.system_instructions || "",
            preferredProviderId: selectedProfile?.provider_slug || null,
            preferredModelKey: selectedProfile?.model || null,
            requestId,
          })).result
          : await mainAIService.generate({
          message: req.body?.message,
          conversationMessages,
          responseLanguage: req.body?.responseLanguage ?? "auto",
          maxOutputTokens: req.body?.maxOutputTokens,
          thinkingLevel: req.body?.thinkingLevel,
          mode: req.body?.mode ?? "main",
          onProgress: canReportProgress ? (update) => progressService.update(progressId, update) : undefined,
          chatAIActivity: true,
          actorUserId,
          requestId,
        });
        aiResponseGenerated = true;
        if (Array.isArray(data?.generatedFiles) && data.generatedFiles.length) {
          const persistedGeneratedFiles = await persistGeneratedChatFiles({
            responseData: data,
            providerManager,
            userId: actorUserId,
          });
          data.generatedFiles = persistedGeneratedFiles;
          await audit("ai.chat.generated_files.stored", "SUCCESS", {
            fileCount: persistedGeneratedFiles.length,
            totalBytes: persistedGeneratedFiles.reduce((sum, item) => sum + item.size, 0),
            provider: providerManager?.getDefaultProviderId?.() || null,
          });
        }
        for (const item of emailAttachmentRecords) await recordEmailAttachmentEvent(item.sourceType, "analysis_completed", "SUCCESS", { fileName: item.fileName, extractedType: item.kind, extractedCharacters: item.extractedCharacters || null, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (pst) await recordPstEvent("ai.chat.pst.analysis_completed", "SUCCESS", { fileName: pst.fileName, messageCount: pst.metrics.messageCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (mbox) await recordMboxEvent("ai.chat.mbox.analysis_completed", "SUCCESS", { fileName: mbox.fileName, messageCount: mbox.metrics.messages, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const document of documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType))) await audit("ai.chat.document.analysis_completed", "SUCCESS", { inputType: "document", fileName: document.fileName, extractedCharacters: document.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.analysis_completed", "SUCCESS", { fileName: item.fileName, extractedCharacters: item.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (ebook) await recordEbookEvent("ai.chat.ebook.analysis_completed", "SUCCESS", { fileName: ebook.fileName, chapterCount: ebook.metrics.chapterCount, extractedCharacters: ebook.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (mhtml) await recordMhtmlEvent("ai.chat.mhtml.analysis_completed", "SUCCESS", { fileName: mhtml.fileName, htmlPartCount: mhtml.metrics.htmlPartCount, extractedCharacters: mhtml.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (email) await recordEmailEvent("ai.chat.email.analysis_completed", "SUCCESS", { fileName: email.fileName, attachmentCount: email.metrics.attachmentCount, extractedCharacters: email.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (outlookMsg) await recordOutlookMsgEvent("ai.chat.outlook_msg.analysis_completed", "SUCCESS", { fileName: outlookMsg.fileName, attachmentCount: outlookMsg.metrics.attachmentCount, extractedCharacters: outlookMsg.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_completed", "SUCCESS", { inputType: "spreadsheet", fileName: spreadsheet.fileName, rowCount: spreadsheet.rowCount, sheetCount: spreadsheet.sheetCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const item of structuredData) await recordStructuredDataEvent("ai.chat.structured_data.analysis_completed", "SUCCESS", { fileName: item.fileName, format: item.format, extractedCharacters: item.text.length, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (presentation) { await recordPresentationEvent("ai.chat.presentation.analysis_completed", "SUCCESS", { fileName: presentation.fileName, slideCount: presentation.metrics.slideCount, extractedImageCount: presentation.metrics.extractedImageCount, skippedImageCount: presentation.metrics.skippedImageCount, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt }); for (const [imageIndex, imageItem] of images.filter((item) => item.source === "presentation").entries()) await recordPresentationEvent("ai.chat.presentation.image_analysis_completed", "SUCCESS", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: imageItem.slideNumber, altText: imageItem.altText || null, imageFileName: imageItem.fileName, provider: data?.provider ?? null, model: data?.model ?? null }); }
        for (const project of developerProjects) await audit("ai.chat.developer_project.analysis_completed", "SUCCESS", { inputType: "developer_project_archive", fileName: project.fileName, includedFiles: project.includedFiles, skippedEntries: project.skippedEntries, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const file of developerFiles) await audit("ai.chat.developer_file.analysis_completed", "SUCCESS", { inputType: "developer_file", fileName: file.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        for (const [index, imageItem] of images.entries()) {
          await audit("ai.chat.image.analysis_completed", "SUCCESS", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, source: imageItem.source || "user", emailSourceType: imageItem.emailSourceType || null, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        }
        if (audio) await recordAudioEvent("ai.chat.audio.analysis_completed", "SUCCESS", { fileName: audio.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (video) await recordVideoEvent("ai.chat.video.claude_analysis_completed", "SUCCESS", { fileName: video.fileName, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (website) await recordWebsiteEvent("ai.chat.website.claude_analysis_completed", "SUCCESS", { host: website.host, provider: data?.provider ?? null, model: data?.model ?? null, durationMs: Date.now() - requestStartedAt });
        if (data?.provider || data?.model) await audit("ai.provider.model.used", "SUCCESS", {
          provider: data.provider ?? null,
          model: data.model ?? null,
          conversationId: req.body?.conversationId ?? null,
        });
        await audit("ai.chat.response.generated", "SUCCESS", {
          response: data?.reply ?? data?.response ?? "",
          provider: data?.provider ?? null,
          model: data?.model ?? null,
          usage: data?.usage ?? null,
          durationMs: Date.now() - requestStartedAt,
          conversationId: req.body?.conversationId ?? null,
        });
        if (persistedUserMessage?.id) {
          await chatDataService.completeTurn({
            userId: req.auth.userId,
            conversationId: req.body.conversationId,
            userMessageId: persistedUserMessage.id,
            assistant: data,
            assistantAttachments: Array.isArray(data?.generatedFiles) ? data.generatedFiles : [],
          });
          turnCompleted = true;
        }
        if (canReportProgress) await progressService.complete(progressId);
        return res.status(200).json({ success: true, message: "Main AI response generated successfully.", data, userMessageId: persistedUserMessage?.id ?? null });
      } catch (error) {
        // Diagnostic logging intentionally excludes request bodies, prompts, credentials,
        // encrypted payloads and attachment contents.
        const safeErrorMessage = String(error?.message || "Chat AI request failed.")
          .replace(/(authorization\\s*[:=]\\s*)Bearer\\s+[^\\s,;]+/gi, "$1[REDACTED]")
          .replace(/(api[_ -]?key|authorization|bearer|access[_ -]?token|refresh[_ -]?token)(\\s*[:=]\\s*)([^\\s,;]+)/gi, "$1$2[REDACTED]")
          .replace(/Bearer\\s+[^\\s,;]+/gi, "Bearer [REDACTED]")
          .slice(0, 500);
        console.error("[Aether Chat API] Request failed", JSON.stringify({
          requestId,
          route: "POST /api/ai/chat",
          statusCode: Number(error?.statusCode) || null,
          errorName: String(error?.name || "Error").slice(0, 100),
          errorCode: String(error?.code || "AI_REQUEST_FAILED").slice(0, 120),
          errorMessage: safeErrorMessage,
          durationMs: Date.now() - requestStartedAt,
          hasMessage: Boolean(message),
          messageLength: message.length,
          hasAttachments: Boolean(
            images.length || documents.length || htmlDocuments.length || ebook || mhtml ||
            email || outlookMsg || mbox || spreadsheets.length || structuredData.length ||
            presentation || developerProjects.length || developerFiles.length || audio ||
            video || website
          ),
        }));
        if (!turnCompleted && persistedUserMessage?.id && chatDataService?.failTurn) {
          try {
            await chatDataService.failTurn({
              userId: req.auth.userId,
              conversationId: req.body?.conversationId,
              userMessageId: persistedUserMessage.id,
              error,
            });
          } catch (persistenceError) {
            console.error("Unable to persist failed Chat AI message status.", persistenceError);
          }
        }
        if (!aiResponseGenerated) for (const item of emailAttachmentRecords) await recordEmailAttachmentEvent(item.sourceType, "analysis_failed", "FAILURE", { fileName: item.fileName, extractedType: item.kind, code: error?.code || "EMAIL_ATTACHMENT_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (pst && !aiResponseGenerated) await recordPstEvent("ai.chat.pst.analysis_failed", "FAILURE", { fileName: pst.fileName, messageCount: pst.metrics.messageCount, code: error?.code || "CHAT_PST_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (mbox && !aiResponseGenerated) await recordMboxEvent("ai.chat.mbox.analysis_failed", "FAILURE", { fileName: mbox.fileName, messageCount: mbox.metrics.messages, code: error?.code || "CHAT_MBOX_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (documents.some((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType)) && !aiResponseGenerated) for (const document of documents.filter((item) => !["email_attachment", "pst", "mbox"].includes(item.inputType))) await audit("ai.chat.document.analysis_failed", "FAILURE", { inputType: "document", fileName: document.fileName, code: error?.code || "AI_DOCUMENT_ANALYSIS_FAILED" });
        if (htmlDocuments.length && !aiResponseGenerated) for (const item of htmlDocuments) await recordHtmlDocumentEvent("ai.chat.html_document.analysis_failed", "FAILURE", { fileName: item.fileName, code: error?.code || "AI_HTML_DOCUMENT_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (ebook && !aiResponseGenerated) await recordEbookEvent("ai.chat.ebook.analysis_failed", "FAILURE", { fileName: ebook.fileName, code: error?.code || "AI_EBOOK_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (mhtml && !aiResponseGenerated) await recordMhtmlEvent("ai.chat.mhtml.analysis_failed", "FAILURE", { fileName: mhtml.fileName, code: error?.code || "AI_MHTML_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (email && !aiResponseGenerated) await recordEmailEvent("ai.chat.email.analysis_failed", "FAILURE", { fileName: email.fileName, code: error?.code || "AI_EMAIL_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (outlookMsg && !aiResponseGenerated) await recordOutlookMsgEvent("ai.chat.outlook_msg.analysis_failed", "FAILURE", { fileName: outlookMsg.fileName, code: error?.code || "AI_OUTLOOK_MSG_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (spreadsheets.length && !aiResponseGenerated) for (const spreadsheet of spreadsheets) await audit("ai.chat.spreadsheet.analysis_failed", "FAILURE", { inputType: "spreadsheet", fileName: spreadsheet.fileName, code: error?.code || "AI_SPREADSHEET_ANALYSIS_FAILED" });
        if (structuredData.length && !aiResponseGenerated) for (const item of structuredData) await recordStructuredDataEvent("ai.chat.structured_data.analysis_failed", "FAILURE", { fileName: item.fileName, format: item.format, code: error?.code || "AI_STRUCTURED_DATA_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (presentation && !aiResponseGenerated) { await recordPresentationEvent("ai.chat.presentation.analysis_failed", "FAILURE", { fileName: presentation.fileName, code: error?.code || "AI_PRESENTATION_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt }); for (const [imageIndex, imageItem] of images.filter((item) => item.source === "presentation").entries()) await recordPresentationEvent("ai.chat.presentation.image_analysis_failed", "FAILURE", { fileName: presentation.fileName, imageIndex: imageIndex + 1, slideNumber: imageItem.slideNumber, altText: imageItem.altText || null, imageFileName: imageItem.fileName, code: error?.code || "AI_PRESENTATION_IMAGE_ANALYSIS_FAILED" }); }
        if (audio && audioTranscription) await recordAudioEvent("ai.chat.audio.analysis_failed", "FAILURE", { fileName: audio.fileName, code: error?.code || "AI_AUDIO_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (video && videoAnalysisDocument) await recordVideoEvent("ai.chat.video.claude_analysis_failed", "FAILURE", { fileName: video.fileName, code: error?.code || "AI_VIDEO_CLAUDE_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (website && websiteAnalysisDocument) await recordWebsiteEvent("ai.chat.website.claude_analysis_failed", "FAILURE", { host: website.host, code: error?.code || "AI_WEBSITE_CLAUDE_ANALYSIS_FAILED", durationMs: Date.now() - requestStartedAt });
        if (developerProjects.length && !aiResponseGenerated) for (const project of developerProjects) await audit("ai.chat.developer_project.analysis_failed", "FAILURE", { inputType: "developer_project_archive", fileName: project.fileName, code: error?.code || "AI_DEVELOPER_PROJECT_ANALYSIS_FAILED" });
        if (developerFiles.length && !aiResponseGenerated) for (const file of developerFiles) await audit("ai.chat.developer_file.analysis_failed", "FAILURE", { inputType: "developer_file", fileName: file.fileName, code: error?.code || "AI_DEVELOPER_FILE_ANALYSIS_FAILED" });
        if (images.length && !aiResponseGenerated) {
          for (const [index, imageItem] of images.entries()) {
            await audit("ai.chat.image.analysis_failed", "FAILURE", { inputType: "image", imageIndex: index + 1, fileName: imageItem.fileName, code: error?.code || "AI_IMAGE_ANALYSIS_FAILED" });
          }
        }
        await audit(aiResponseGenerated ? "ai.chat.response.persistence_failed" : "ai.chat.response.failed", "FAILURE", { code: error?.code || "AI_REQUEST_FAILED", statusCode: error?.statusCode ?? null, durationMs: Date.now() - requestStartedAt, message: error?.message || "Chat AI request failed." });
        if (canReportProgress) {
          try { await progressService.fail(progressId, error?.message || "AI request failed."); } catch { /* progress reporting must not mask the AI error */ }
        }
        const status = Number(error?.statusCode);
        const safeStatus = status >= 400 && status <= 599 ? status : 502;
        return res.status(safeStatus).json({ success: false, message: error?.message || "Main AI could not complete the request.", code: error?.code || "AI_REQUEST_FAILED", requestId: req.requestId || null });
      }
    },
  });
}
