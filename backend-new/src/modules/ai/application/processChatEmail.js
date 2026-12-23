import { parseEmlDataUrl } from "../infrastructure/chat-parsers/emailArchiveInputParser.js";
import { extractEmlMessage } from "../infrastructure/chat-parsers/emailParser.js";

const MAX_EMAIL_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

function createEmailError(code, message, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

export async function processChatEmail({
  rawEmail,
  totalExtractedChars = 0,
  recordEvent = async () => {},
} = {}) {
  const safeRecordEvent = async (...args) => {
    try { await recordEvent(...args); } catch { /* Email audit must never interrupt Chat AI */ }
  };
  if (rawEmail === undefined || rawEmail === null) {
    return { email: null, totalExtractedChars };
  }

  const parsedEmail = parseEmlDataUrl(rawEmail);
  const { fileName, bytes } = parsedEmail;
  if (!parsedEmail.typeValid || !parsedEmail.isBase64Valid) {
    await safeRecordEvent("ai.chat.email.validation_failed", "FAILURE", {
      fileName, code: "CHAT_EML_TYPE_INVALID",
    });
    throw createEmailError("CHAT_EML_TYPE_INVALID", "Upload a valid .eml email message.");
  }
  if (bytes.length > MAX_EMAIL_BYTES) {
    await safeRecordEvent("ai.chat.email.validation_failed", "FAILURE", {
      fileName, sizeBytes: bytes.length, code: "CHAT_EML_TOO_LARGE",
    });
    throw createEmailError("CHAT_EML_TOO_LARGE", "An EML email file must be 15 MB or smaller.", 413);
  }

  await safeRecordEvent("ai.chat.email.received", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.email.validated", "SUCCESS", { fileName, sizeBytes: bytes.length });
  await safeRecordEvent("ai.chat.email.extraction_started", "STARTED", { fileName });
  try {
    const extracted = extractEmlMessage(bytes);
    if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) {
      throw createEmailError(
        "CHAT_EML_TEXT_TOO_LARGE",
        "Combined extracted email and document text exceeds the 100,000 character limit.",
        413,
      );
    }
    const email = {
      fileName,
      mimeType: "message/rfc822",
      text: extracted.text,
      sizeBytes: bytes.length,
      metrics: extracted,
      inputType: "email",
    };
    await safeRecordEvent("ai.chat.email.extracted", "SUCCESS", {
      fileName,
      subjectPresent: Boolean(extracted.subject),
      attachmentCount: extracted.attachmentCount,
      extractableAttachmentCount: extracted.attachments.length,
      mimePartCount: extracted.partCount,
      expandedBytes: extracted.expandedBytes,
      extractedCharacters: extracted.extractedCharacters,
    });
    return { email, totalExtractedChars: totalExtractedChars + extracted.text.length };
  } catch (error) {
    await safeRecordEvent("ai.chat.email.extraction_failed", "FAILURE", {
      fileName, code: error?.code || "CHAT_EML_EXTRACTION_FAILED",
    });
    throw createEmailError(
      error?.code || "CHAT_EML_EXTRACTION_FAILED",
      error?.message || "Unable to extract this email message.",
      Number(error?.statusCode) === 413 ? 413 : 400,
    );
  }
}
