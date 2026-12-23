import { parseDocumentDataUrl } from "../infrastructure/chat-parsers/documentInputParser.js";
import { inspectDocumentSignature } from "../infrastructure/chat-parsers/documentSignatureParser.js";
import { extractDocumentText } from "../infrastructure/chat-parsers/documentParser.js";

const MAX_DOCUMENTS = 5;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_DOCUMENT_BYTES = 20 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

function createDocumentError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatDocuments({ rawDocuments, documentsProvided = false, recordEvent = async () => {} } = {}) {
  const safeRecordEvent = async (...args) => { try { await safeRecordEvent(...args); } catch { /* document audit must never interrupt Chat AI */ } };
  const items = Array.isArray(rawDocuments) ? rawDocuments : [];
  if (documentsProvided && (!Array.isArray(rawDocuments) || items.length < 1 || items.length > MAX_DOCUMENTS)) {
    const error = createDocumentError("CHAT_DOCUMENT_COUNT_INVALID", "Attach between 1 and 5 documents.");
    await safeRecordEvent("ai.chat.document.validation_failed", "FAILURE", { code: error.code });
    throw error;
  }

  const documents = [];
  let totalDocumentBytes = 0;
  let totalExtractedChars = 0;

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const parsed = parseDocumentDataUrl(item, index);
    const { fileName, mimeType, bytes } = parsed;

    const reject = async (code, message, details = {}, statusCode = 400) => {
      await safeRecordEvent("ai.chat.document.validation_failed", "FAILURE", { fileName, ...details, code });
      throw createDocumentError(code, message, statusCode);
    };

    if (!parsed.typeValid) {
      await reject("CHAT_DOCUMENT_TYPE_INVALID", "Upload PDF, DOCX, ODT, TXT, RTF, Markdown, LOG, YAML, SQL or LaTeX documents only.");
    }
    if (!parsed.dataValid) {
      await reject("CHAT_DOCUMENT_INVALID", "Document data is malformed.", { mimeType });
    }
    if (bytes.length > MAX_DOCUMENT_BYTES || (totalDocumentBytes += bytes.length) > MAX_TOTAL_DOCUMENT_BYTES) {
      await reject("CHAT_DOCUMENT_TOO_LARGE", "Each document must be 10 MB or smaller and all documents together must be 20 MB or smaller.", { mimeType, sizeBytes: bytes.length }, 413);
    }

    const { isPdf, isDocx, isOdt, isRtf, isText } = inspectDocumentSignature({ fileName, mimeType, bytes });
    if (!(isPdf || isDocx || isOdt || isRtf || isText)) {
      await reject("CHAT_DOCUMENT_SIGNATURE_INVALID", "The document content does not match its declared file type.", { mimeType });
    }

    await safeRecordEvent("ai.chat.document.received", "SUCCESS", { inputType: "document", fileName, mimeType, sizeBytes: bytes.length });
    await safeRecordEvent("ai.chat.document.validated", "SUCCESS", { inputType: "document", fileName, mimeType, sizeBytes: bytes.length });
    await safeRecordEvent("ai.chat.document.text_extraction_started", "STARTED", { fileName, mimeType });

    try {
      const extracted = await extractDocumentText({
        bytes,
        isPdf,
        isDocx,
        isOdt,
        isRtf,
        clientExtractedText: typeof item?.extractedText === "string" ? item.extractedText.trim() : "",
      });
      const extractedText = extracted.text;
      if (!extractedText) throw createDocumentError("CHAT_DOCUMENT_EMPTY", "No readable text was found in this document.");
      if (extractedText.length > MAX_EXTRACTED_CHARS || totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) {
        throw createDocumentError("CHAT_DOCUMENT_TEXT_TOO_LARGE", "Extracted document text exceeds the 100,000 character limit.", 413);
      }
      totalExtractedChars += extractedText.length;
      documents.push({ fileName, mimeType, text: extractedText, sizeBytes: bytes.length, pageCount: extracted.pageCount });
      await safeRecordEvent("ai.chat.document.text_extracted", "SUCCESS", {
        fileName, mimeType, extractedCharacters: extractedText.length,
        pageCount: extracted.pageCount, browserTextProvided: extracted.browserTextProvided,
      });
    } catch (error) {
      await safeRecordEvent("ai.chat.document.text_extraction_failed", "FAILURE", {
        fileName, mimeType, code: error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED",
      });
      throw createDocumentError(
        error?.code || "CHAT_DOCUMENT_EXTRACTION_FAILED",
        error?.message || "Unable to extract text from this document.",
        Number(error?.statusCode) === 413 ? 413 : 400,
      );
    }
  }

  return { documents, totalDocumentBytes, totalExtractedChars };
}
