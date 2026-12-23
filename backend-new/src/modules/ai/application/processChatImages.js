import { parseImageInput } from "../infrastructure/chat-parsers/imageInputParser.js";

function createImageError(statusCode, code, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

export async function processChatImages({
  rawImages = [],
  hasImageInput = false,
  emailAttachmentImages = [],
  otherAttachmentBytes = 0,
  maxImages = 20,
  maxImageBytes = 5 * 1024 * 1024,
  maxTotalImageBytes = 40 * 1024 * 1024,
  maxTotalAttachmentBytes = 40 * 1024 * 1024,
  recordValidationFailure = async () => {},
  recordEmailAttachmentEvent = async () => {},
} = {}) {
  const fail = async (code, mimeType = null, statusCode = 400, message = "Upload valid JPEG, PNG, WEBP or GIF images.") => {
    await recordValidationFailure(code, mimeType);
    throw createImageError(statusCode, code, message);
  };

  if (hasImageInput && (!Array.isArray(rawImages) || rawImages.length < 1 || rawImages.length > maxImages)) {
    await fail("CHAT_IMAGE_COUNT_INVALID", null, 400, "Attach between 1 and 20 images.");
  }

  const images = [];
  let totalImageBytes = 0;
  for (let index = 0; index < rawImages.length; index += 1) {
    const parsedImage = parseImageInput(rawImages[index], index);
    if (!parsedImage) await fail("CHAT_IMAGE_INVALID");
    const { mimeType, encoded, bytes: imageBytes, isBase64Valid, signatureValid } = parsedImage;
    if (!imageBytes.length || !isBase64Valid) await fail("CHAT_IMAGE_INVALID", mimeType, 400, "Image data is malformed.");
    if (imageBytes.length > maxImageBytes) await fail("CHAT_IMAGE_TOO_LARGE", mimeType, 413, "Each image must be 5 MB or smaller.");
    totalImageBytes += imageBytes.length;
    if (totalImageBytes > maxTotalImageBytes || totalImageBytes + otherAttachmentBytes > maxTotalAttachmentBytes) {
      await fail("CHAT_IMAGES_TOTAL_TOO_LARGE", mimeType, 413, "All attached files together must be 40 MB or smaller.");
    }
    if (!signatureValid) await fail("CHAT_IMAGE_TYPE_MISMATCH", mimeType, 400, "Image content does not match its declared file type.");
    images.push({ mimeType, data: encoded, fileName: parsedImage.fileName, sizeBytes: imageBytes.length });
  }

  let emailAttachmentImageBytes = 0;
  for (const attachmentImage of emailAttachmentImages) {
    if (images.length >= maxImages || totalImageBytes + attachmentImage.sizeBytes > maxTotalImageBytes) {
      await recordEmailAttachmentEvent(attachmentImage.sourceType, "analysis_skipped", "FAILURE", {
        fileName: attachmentImage.fileName,
        code: "EMAIL_ATTACHMENT_IMAGE_LIMIT",
      });
      continue;
    }
    images.push({
      mimeType: attachmentImage.mimeType,
      data: attachmentImage.data,
      fileName: attachmentImage.fileName,
      sizeBytes: attachmentImage.sizeBytes,
      source: "email_attachment",
      emailSourceType: attachmentImage.sourceType,
    });
    totalImageBytes += attachmentImage.sizeBytes;
    emailAttachmentImageBytes += attachmentImage.sizeBytes;
  }

  return { images, totalImageBytes, emailAttachmentImageBytes };
}
