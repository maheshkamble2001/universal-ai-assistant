import { extractEmailAttachmentContent } from "../infrastructure/chat-parsers/emailAttachmentParser.js";

export async function processChatEmailAttachments({
  attachments = [],
  maxDocuments = 0,
  totalExtractedChars = 0,
  recordEvent = async () => {},
  extractAttachment = extractEmailAttachmentContent,
} = {}) {
  const emailAttachmentDocuments = [];
  const emailAttachmentImages = [];
  const emailAttachmentRecords = [];
  let emailAttachmentImageBytes = 0;
  let emailAttachmentTextCharacters = 0;

  const inputs = (Array.isArray(attachments) ? attachments : []).slice(0, 10);
  const record = async (sourceType, action, outcome, details = {}) => {
    try {
      await recordEvent(sourceType, action, outcome, details);
    } catch { /* email attachment audit must never interrupt Chat AI */ }
  };

  for (const [index, attachment] of inputs.entries()) {
    const sourceType = attachment.sourceType;
    const fileName = String(attachment.fileName || "email-attachment").slice(0, 120);
    const details = {
      attachmentIndex: index + 1,
      fileName,
      mimeType: attachment.mimeType || "application/octet-stream",
      sizeBytes: attachment.bytes?.length || 0,
    };
    await record(sourceType, "received", "SUCCESS", details);
    await record(sourceType, "validated", "SUCCESS", details);
    await record(sourceType, "extraction_started", "STARTED", details);

    const extracted = await extractAttachment(attachment);
    if (extracted.status === "image") {
      if (emailAttachmentImages.length >= 10 || emailAttachmentImageBytes + extracted.sizeBytes > 15 * 1024 * 1024) {
        await record(sourceType, "extraction_skipped", "FAILURE", { ...details, code: "EMAIL_ATTACHMENT_IMAGE_LIMIT" });
        continue;
      }
      emailAttachmentImages.push({ ...extracted, sourceType });
      emailAttachmentRecords.push({ sourceType, fileName, kind: "image", sizeBytes: extracted.sizeBytes });
      emailAttachmentImageBytes += extracted.sizeBytes;
      await record(sourceType, "extracted", "SUCCESS", { ...details, extractedType: "image", extractedBytes: extracted.sizeBytes });
    } else if (extracted.status === "document") {
      if (totalExtractedChars + emailAttachmentTextCharacters + extracted.text.length > 100_000 || emailAttachmentDocuments.length >= maxDocuments) {
        await record(sourceType, "extraction_skipped", "FAILURE", { ...details, code: "EMAIL_ATTACHMENT_TEXT_LIMIT" });
        continue;
      }
      emailAttachmentTextCharacters += extracted.text.length;
      emailAttachmentDocuments.push({
        fileName: extracted.fileName,
        mimeType: extracted.mimeType,
        text: extracted.text,
        sizeBytes: extracted.sizeBytes,
        inputType: "email_attachment",
        sourceType,
        metadata: extracted.metadata,
      });
      emailAttachmentRecords.push({ sourceType, fileName, kind: "document", extractedCharacters: extracted.text.length });
      await record(sourceType, "extracted", "SUCCESS", { ...details, extractedType: "document", extractedCharacters: extracted.text.length });
    } else if (extracted.status === "failed") {
      await record(sourceType, "extraction_failed", "FAILURE", { ...details, code: extracted.reason || "EMAIL_ATTACHMENT_EXTRACTION_FAILED" });
    } else {
      await record(sourceType, "extraction_skipped", "FAILURE", { ...details, code: extracted.reason || "EMAIL_ATTACHMENT_UNSUPPORTED" });
    }
  }

  return {
    emailAttachmentDocuments,
    emailAttachmentImages,
    emailAttachmentRecords,
    emailAttachmentImageBytes,
    emailAttachmentTextCharacters,
  };
}
