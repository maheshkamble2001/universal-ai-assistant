import { parseOutlookPstDataUrl } from "../infrastructure/chat-parsers/emailArchiveInputParser.js";
import { extractOutlookPst } from "../infrastructure/chat-parsers/emailParser.js";

const MAX_OUTLOOK_PST_BYTES = 20 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

function createOutlookPstError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatOutlookPst({
  rawPst,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  extractMailbox = extractOutlookPst,
} = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* PST archive audit must never interrupt Chat AI */ }
  };
  if (rawPst === undefined || rawPst === null) {
    return { pst: null, totalExtractedChars };
  }

  const parsed = parseOutlookPstDataUrl(rawPst);
  const { fileName, bytes } = parsed;
  if (!parsed.typeValid || !parsed.isBase64Valid) {
    await safeRecordEvent("ai.chat.pst.validation_failed", "FAILURE", {
      fileName, code: "CHAT_PST_TYPE_INVALID",
    });
    throw createOutlookPstError("CHAT_PST_TYPE_INVALID", "Upload a valid Outlook .pst mailbox archive.");
  }
  if (bytes.length > MAX_OUTLOOK_PST_BYTES) {
    await safeRecordEvent("ai.chat.pst.validation_failed", "FAILURE", {
      fileName, sizeBytes: bytes.length, code: "CHAT_PST_TOO_LARGE",
    });
    throw createOutlookPstError("CHAT_PST_TOO_LARGE", "An Outlook PST archive must be 20 MB or smaller.", 413);
  }

  await safeRecordEvent("ai.chat.pst.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.pst.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.pst.extraction_started", "STARTED", { fileName });
  try {
    const extracted = extractMailbox(bytes);
    const truncationNote = extracted.truncated
      ? "\n\n[Mailbox extraction was bounded: up to 50 readable emails, 200 folders and 500 scanned mailbox items. The full PST archive may contain additional content.]"
      : "";
    const extractedText = extracted.truncated
      ? extracted.text.slice(0, Math.max(0, MAX_EXTRACTED_CHARS - truncationNote.length)) + truncationNote
      : extracted.text;
    if (totalExtractedChars + extractedText.length > MAX_EXTRACTED_CHARS) {
      throw createOutlookPstError(
        "CHAT_PST_TEXT_TOO_LARGE",
        "Combined extracted email and document text exceeds the 100,000 character limit.",
        413,
      );
    }

    const pst = {
      fileName,
      mimeType: "application/vnd.ms-outlook-pst",
      text: extractedText,
      sizeBytes: bytes.length,
      metrics: extracted,
      inputType: "pst",
    };
    await safeRecordEvent("ai.chat.pst.extracted", "SUCCESS", {
      fileName,
      messageCount: extracted.messageCount,
      scannedMessages: extracted.scannedMessages,
      skippedItems: extracted.skippedItems,
      extractedAttachmentCount: extracted.attachments.length,
      extractedAttachmentBytes: extracted.extractedAttachmentBytes,
      extractedCharacters: extracted.extractedTextCharacters,
      truncated: extracted.truncated,
    });
    for (const [messageIndex, item] of extracted.messages.entries()) {
      await safeRecordEvent("ai.chat.pst.message.extracted", "SUCCESS", {
        fileName,
        messageIndex: messageIndex + 1,
        folderDepth: item.folderPath ? item.folderPath.split("/").length : 0,
        subjectPresent: Boolean(item.subject),
        attachmentCount: item.attachmentCount,
        extractedCharacters: item.text.length,
      });
    }
    return { pst, totalExtractedChars: totalExtractedChars + extractedText.length };
  } catch (error) {
    await safeRecordEvent("ai.chat.pst.extraction_failed", "FAILURE", {
      fileName, code: error?.code || "CHAT_PST_EXTRACTION_FAILED",
    });
    throw createOutlookPstError(
      error?.code || "CHAT_PST_EXTRACTION_FAILED",
      error?.message || "Unable to extract this Outlook PST mailbox.",
      Number(error?.statusCode) === 413 ? 413 : Number(error?.statusCode) === 503 ? 503 : 400,
    );
  }
}
