import { inflateRawSync } from "node:zlib";
import { SaxesParser } from "saxes";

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

export { extractPresentationPptx };
