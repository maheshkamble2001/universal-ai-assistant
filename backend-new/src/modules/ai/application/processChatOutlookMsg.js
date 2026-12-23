import { parseOutlookMsgDataUrl } from "../infrastructure/chat-parsers/emailArchiveInputParser.js";
import { extractOutlookMsg } from "../infrastructure/chat-parsers/emailParser.js";

const MAX_OUTLOOK_MSG_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

function createOutlookMsgError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatOutlookMsg({
  rawOutlookMsg,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  extractMessage = extractOutlookMsg,
} = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* Outlook MSG audit must never interrupt Chat AI */ }
  };
  if (rawOutlookMsg === undefined || rawOutlookMsg === null) {
    return { outlookMsg: null, totalExtractedChars };
  }

  const parsed = parseOutlookMsgDataUrl(rawOutlookMsg);
  const { fileName, bytes } = parsed;
  if (!parsed.typeValid || !parsed.isBase64Valid) {
    await safeRecordEvent("ai.chat.outlook_msg.validation_failed", "FAILURE", {
      fileName, code: "CHAT_MSG_TYPE_INVALID",
    });
    throw createOutlookMsgError("CHAT_MSG_TYPE_INVALID", "Upload a valid Outlook .msg email file.");
  }
  if (bytes.length > MAX_OUTLOOK_MSG_BYTES) {
    await safeRecordEvent("ai.chat.outlook_msg.validation_failed", "FAILURE", {
      fileName, sizeBytes: bytes.length, code: "CHAT_MSG_TOO_LARGE",
    });
    throw createOutlookMsgError("CHAT_MSG_TOO_LARGE", "An Outlook MSG file must be 15 MB or smaller.", 413);
  }

  await safeRecordEvent("ai.chat.outlook_msg.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.outlook_msg.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.outlook_msg.extraction_started", "STARTED", { fileName });
  try {
    const extracted = extractMessage(bytes);
    if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) {
      throw createOutlookMsgError(
        "CHAT_MSG_TEXT_TOO_LARGE",
        "Combined extracted email and document text exceeds the 100,000 character limit.",
        413,
      );
    }
    const outlookMsg = {
      fileName,
      mimeType: "application/vnd.ms-outlook",
      text: extracted.text,
      sizeBytes: bytes.length,
      metrics: extracted,
      inputType: "outlook_msg",
    };
    await safeRecordEvent("ai.chat.outlook_msg.extracted", "SUCCESS", {
      fileName,
      subjectPresent: Boolean(extracted.subject),
      recipientCount: extracted.recipientCount,
      attachmentCount: extracted.attachmentCount,
      attachmentMetadataBytes: extracted.attachmentMetadataBytes,
      extractedAttachmentCount: extracted.attachments.length,
      extractedAttachmentBytes: extracted.extractedAttachmentBytes,
      extractedCharacters: extracted.extractedCharacters,
    });
    return { outlookMsg, totalExtractedChars: totalExtractedChars + extracted.text.length };
  } catch (error) {
    await safeRecordEvent("ai.chat.outlook_msg.extraction_failed", "FAILURE", {
      fileName, code: error?.code || "CHAT_MSG_EXTRACTION_FAILED",
    });
    throw createOutlookMsgError(
      error?.code || "CHAT_MSG_EXTRACTION_FAILED",
      error?.message || "Unable to extract this Outlook MSG email.",
      Number(error?.statusCode) === 413 ? 413 : 400,
    );
  }
}
