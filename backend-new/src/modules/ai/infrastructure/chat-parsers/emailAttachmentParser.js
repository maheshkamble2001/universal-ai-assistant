import ExcelJS from "exceljs";
import csvParser from "csv-parser";
import { Readable } from "node:stream";
import { parseDocxDocument, parsePdfDocument } from "./documentParser.js";
import { inspectStructuredJson, inspectStructuredXml } from "./structuredDataParser.js";
import { validateEmailOfficeZipArchive } from "./emailParser.js";
import { DEVELOPER_TEXT_EXTENSIONS, extractDeveloperProjectZip } from "./developerArchiveParser.js";
import { extractPresentationPptx } from "./presentationParser.js";
import { extractEpubArchive } from "./epubParser.js";
import { extractMhtmlArchive } from "./mhtmlParser.js";

export async function extractEmailAttachmentContent(attachment) {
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
      const parsed = await parsePdfDocument(bytes); text = parsed.text || ""; metadata.pageCount = parsed.numpages ?? null;
    } else if (extension === ".docx" && bytes.subarray(0, 2).toString("ascii") === "PK") {
      validateEmailOfficeZipArchive(bytes);
      const parsed = await parseDocxDocument(bytes); text = parsed.value || "";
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
