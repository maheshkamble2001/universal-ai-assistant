import { parseHtmlDocumentDataUrl } from "../infrastructure/chat-parsers/htmlDocumentInputParser.js";
import { extractHtmlDocument } from "../infrastructure/chat-parsers/htmlDocumentParser.js";

const MAX_HTML_DOCUMENTS = 5;
const MAX_HTML_DOCUMENT_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_HTML_DOCUMENT_BYTES = 15 * 1024 * 1024;
const MAX_HTML_EXTRACTED_CHARS = 100_000;

function createHtmlDocumentError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatHtmlDocuments({ rawHtmlDocuments, documentsProvided = false, recordEvent = async () => {} } = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* HTML document audit must never interrupt Chat AI */ }
  };
  const items = Array.isArray(rawHtmlDocuments) ? rawHtmlDocuments : [];
  if (documentsProvided && (!Array.isArray(rawHtmlDocuments) || items.length < 1 || items.length > MAX_HTML_DOCUMENTS)) {
    const error = createHtmlDocumentError("CHAT_HTML_DOCUMENT_COUNT_INVALID", "Attach between 1 and 5 HTML documents.");
    await safeRecordEvent("ai.chat.html_document.validation_failed", "FAILURE", { code: error.code });
    throw error;
  }

  const htmlDocuments = [];
  let totalHtmlDocumentBytes = 0;
  let totalHtmlExtractedCharacters = 0;

  for (let index = 0; index < items.length; index += 1) {
    const parsed = parseHtmlDocumentDataUrl(items[index], index);
    const { fileName, mimeType, bytes } = parsed;
    const reject = async (code, message, details = {}, statusCode = 400) => {
      await safeRecordEvent("ai.chat.html_document.validation_failed", "FAILURE", { fileName, ...details, code });
      throw createHtmlDocumentError(code, message, statusCode);
    };

    if (!parsed.typeValid) {
      await reject("CHAT_HTML_DOCUMENT_TYPE_INVALID", "Upload HTML, HTM or XHTML documents only.");
    }
    if (!parsed.dataValid) {
      await reject("CHAT_HTML_DOCUMENT_INVALID", "HTML document data is malformed.", { mimeType });
    }
    if (bytes.length > MAX_HTML_DOCUMENT_BYTES || (totalHtmlDocumentBytes += bytes.length) > MAX_TOTAL_HTML_DOCUMENT_BYTES) {
      await reject("CHAT_HTML_DOCUMENT_TOO_LARGE", "Each HTML document must be 5 MB or smaller and all HTML documents together must be 15 MB or smaller.", { mimeType, sizeBytes: bytes.length }, 413);
    }

    await safeRecordEvent("ai.chat.html_document.received", "SUCCESS", { fileName, mimeType, sizeBytes: bytes.length });
    await safeRecordEvent("ai.chat.html_document.validated", "SUCCESS", { fileName, mimeType, sizeBytes: bytes.length });
    await safeRecordEvent("ai.chat.html_document.extraction_started", "STARTED", { fileName, mimeType });
    try {
      const parsedHtml = extractHtmlDocument(bytes, MAX_HTML_EXTRACTED_CHARS - totalHtmlExtractedCharacters);
      const extractedText = parsedHtml.text;
      totalHtmlExtractedCharacters += extractedText.length;
      htmlDocuments.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, inputType: "html_document" });
      await safeRecordEvent("ai.chat.html_document.extracted", "SUCCESS", {
        fileName, mimeType, extractedCharacters: extractedText.length,
        titlePresent: Boolean(parsedHtml.title), descriptionPresent: Boolean(parsedHtml.description),
      });
    } catch (error) {
      await safeRecordEvent("ai.chat.html_document.extraction_failed", "FAILURE", {
        fileName, mimeType, code: error?.code || "CHAT_HTML_DOCUMENT_EXTRACTION_FAILED",
      });
      throw createHtmlDocumentError(
        error?.code || "CHAT_HTML_DOCUMENT_EXTRACTION_FAILED",
        error?.message || "Unable to extract text from this HTML document.",
        Number(error?.statusCode) === 413 ? 413 : 400,
      );
    }
  }

  return { htmlDocuments, totalHtmlDocumentBytes, totalHtmlExtractedCharacters };
}
