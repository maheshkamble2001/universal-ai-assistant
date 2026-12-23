import { parseMboxDataUrl } from "../infrastructure/chat-parsers/emailArchiveInputParser.js";
import { extractMboxArchive } from "../infrastructure/chat-parsers/emailParser.js";

const MAX_MBOX_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

function createMboxError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatMbox({
  rawMbox,
  totalExtractedChars = 0,
  recordEvent = async () => {},
} = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* MBOX audit must never interrupt Chat AI */ }
  };
  if (rawMbox === undefined || rawMbox === null) {
    return { mbox: null, totalExtractedChars };
  }

  const parsedMbox = parseMboxDataUrl(rawMbox);
  const { fileName, bytes } = parsedMbox;
  if (!parsedMbox.typeValid || !parsedMbox.isBase64Valid) {
    await safeRecordEvent("ai.chat.mbox.validation_failed", "FAILURE", {
      fileName, code: "CHAT_MBOX_TYPE_INVALID",
    });
    throw createMboxError("CHAT_MBOX_TYPE_INVALID", "Upload a valid .mbox or .mbx mailbox archive.");
  }
  if (bytes.length > MAX_MBOX_BYTES) {
    await safeRecordEvent("ai.chat.mbox.validation_failed", "FAILURE", {
      fileName, sizeBytes: bytes.length, code: "CHAT_MBOX_TOO_LARGE",
    });
    throw createMboxError("CHAT_MBOX_TOO_LARGE", "An MBOX archive must be 15 MB or smaller.", 413);
  }

  await safeRecordEvent("ai.chat.mbox.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.mbox.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.mbox.extraction_started", "STARTED", { fileName });
  try {
    const extracted = extractMboxArchive(bytes);
    if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) {
      throw createMboxError(
        "CHAT_MBOX_TEXT_TOO_LARGE",
        "Combined extracted email and document text exceeds the 100,000 character limit.",
        413,
      );
    }
    const mbox = {
      fileName,
      mimeType: "application/mbox",
      text: extracted.text,
      sizeBytes: bytes.length,
      metrics: extracted,
      inputType: "mbox",
    };
    await safeRecordEvent("ai.chat.mbox.extracted", "SUCCESS", {
      fileName,
      messageCount: extracted.messages,
      availableMessageCount: extracted.availableMessageCount,
      attachmentCount: extracted.attachmentCount,
      extractedAttachmentBytes: extracted.extractedAttachmentBytes,
      extractedCharacters: extracted.extractedCharacters,
      skippedMessages: extracted.skippedMessages,
      truncated: extracted.truncated,
    });
    return { mbox, totalExtractedChars: totalExtractedChars + extracted.text.length };
  } catch (error) {
    await safeRecordEvent("ai.chat.mbox.extraction_failed", "FAILURE", {
      fileName, code: error?.code || "CHAT_MBOX_EXTRACTION_FAILED",
    });
    throw createMboxError(
      error?.code || "CHAT_MBOX_EXTRACTION_FAILED",
      error?.message || "Unable to extract this MBOX mailbox.",
      Number(error?.statusCode) === 413 ? 413 : 400,
    );
  }
}
