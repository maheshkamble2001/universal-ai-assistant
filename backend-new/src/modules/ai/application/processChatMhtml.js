import { parseMhtmlDataUrl } from "../infrastructure/chat-parsers/emailArchiveInputParser.js";
import { extractMhtmlArchive } from "../infrastructure/chat-parsers/mhtmlParser.js";

const MAX_MHTML_BYTES = 15 * 1024 * 1024;

function createMhtmlError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatMhtml({ rawMhtml, recordEvent = async () => {} } = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* MHTML audit must never interrupt Chat AI */ }
  };
  if (rawMhtml === undefined || rawMhtml === null) return { mhtml: null };

  const parsedMhtml = parseMhtmlDataUrl(rawMhtml);
  const { fileName, bytes } = parsedMhtml;
  if (!parsedMhtml.typeValid || !parsedMhtml.isBase64Valid) {
    await safeRecordEvent("ai.chat.mhtml.validation_failed", "FAILURE", {
      fileName, code: "CHAT_MHTML_TYPE_INVALID",
    });
    throw createMhtmlError("CHAT_MHTML_TYPE_INVALID", "Upload a valid MHTML or MHT web archive.");
  }
  if (bytes.length > MAX_MHTML_BYTES) {
    await safeRecordEvent("ai.chat.mhtml.validation_failed", "FAILURE", {
      fileName, sizeBytes: bytes.length, code: "CHAT_MHTML_TOO_LARGE",
    });
    throw createMhtmlError("CHAT_MHTML_TOO_LARGE", "An MHTML web archive must be 15 MB or smaller.", 413);
  }

  await safeRecordEvent("ai.chat.mhtml.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.mhtml.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.mhtml.extraction_started", "STARTED", { fileName });
  try {
    const extracted = extractMhtmlArchive(bytes);
    const mhtml = {
      fileName,
      mimeType: "application/x-mimearchive",
      text: extracted.text,
      sizeBytes: bytes.length,
      metrics: extracted,
      inputType: "mhtml",
    };
    await safeRecordEvent("ai.chat.mhtml.extracted", "SUCCESS", {
      fileName,
      title: extracted.title || null,
      htmlPartCount: extracted.htmlPartCount,
      expandedBytes: extracted.expandedBytes,
      extractedCharacters: extracted.extractedCharacters,
    });
    return { mhtml };
  } catch (error) {
    await safeRecordEvent("ai.chat.mhtml.extraction_failed", "FAILURE", {
      fileName, code: error?.code || "CHAT_MHTML_EXTRACTION_FAILED",
    });
    throw createMhtmlError(
      error?.code || "CHAT_MHTML_EXTRACTION_FAILED",
      error?.message || "Unable to extract this MHTML web archive.",
      Number(error?.statusCode) === 413 ? 413 : 400,
    );
  }
}
