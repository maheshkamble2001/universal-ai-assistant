import { parseEpubDataUrl } from "../infrastructure/chat-parsers/epubInputParser.js";
import { extractEpubArchive } from "../infrastructure/chat-parsers/epubParser.js";

const MAX_EPUB_BYTES = 15 * 1024 * 1024;

function createEbookError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatEbook({ rawEbook, recordEvent = async () => {} } = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* eBook audit must never interrupt Chat AI */ }
  };
  if (rawEbook === undefined || rawEbook === null) return { ebook: null };

  const parsedEbook = parseEpubDataUrl(rawEbook);
  const { fileName, bytes } = parsedEbook;
  if (!parsedEbook.valid) {
    await safeRecordEvent("ai.chat.ebook.validation_failed", "FAILURE", { fileName, code: "CHAT_EPUB_TYPE_INVALID" });
    throw createEbookError("CHAT_EPUB_TYPE_INVALID", "Upload a valid EPUB eBook file.");
  }
  if (bytes.length > MAX_EPUB_BYTES) {
    await safeRecordEvent("ai.chat.ebook.validation_failed", "FAILURE", { fileName, sizeBytes: bytes.length, code: "CHAT_EPUB_TOO_LARGE" });
    throw createEbookError("CHAT_EPUB_TOO_LARGE", "An EPUB eBook must be 15 MB or smaller.", 413);
  }

  await safeRecordEvent("ai.chat.ebook.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.ebook.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.ebook.extraction_started", "STARTED", { fileName });
  try {
    const extracted = extractEpubArchive(bytes);
    const ebook = { fileName, mimeType: "application/epub+zip", text: extracted.text, sizeBytes: bytes.length, metrics: extracted, inputType: "ebook" };
    await safeRecordEvent("ai.chat.ebook.extracted", "SUCCESS", {
      fileName, title: extracted.title || null, creator: extracted.creator || null,
      chapterCount: extracted.chapterCount, expandedBytes: extracted.expandedBytes,
      extractedCharacters: extracted.extractedCharacters,
    });
    return { ebook };
  } catch (error) {
    await safeRecordEvent("ai.chat.ebook.extraction_failed", "FAILURE", {
      fileName, code: error?.code || "CHAT_EPUB_EXTRACTION_FAILED",
    });
    throw createEbookError(
      error?.code || "CHAT_EPUB_EXTRACTION_FAILED",
      error?.message || "Unable to extract this EPUB eBook.",
      Number(error?.statusCode) === 413 ? 413 : 400,
    );
  }
}
