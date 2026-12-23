import { extractPresentationPptx } from "../infrastructure/chat-parsers/presentationParser.js";
import { parsePresentationDataUrl } from "../infrastructure/chat-parsers/presentationInputParser.js";

const MAX_PRESENTATION_BYTES = 15 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;

async function recordSafely(recordEvent, action, outcome, details = {}) {
  try { await recordEvent(action, outcome, details); }
  catch { /* presentation audit must never interrupt Chat AI */ }
}

export async function parseChatPresentation({
  rawPresentation,
  recordEvent = async () => {},
  parseInput = parsePresentationDataUrl,
} = {}) {
  if (rawPresentation === undefined || rawPresentation === null) return null;

  const parsed = parseInput(rawPresentation);
  const { fileName, mimeType, bytes } = parsed;
  if (!parsed.valid) {
    await recordSafely(recordEvent, "ai.chat.presentation.validation_failed", "FAILURE", {
      fileName, code: "CHAT_PRESENTATION_TYPE_INVALID",
    });
    throw Object.assign(new Error("Upload a valid PPTX presentation file. Legacy PPT files are not supported yet."), {
      code: "CHAT_PRESENTATION_TYPE_INVALID", statusCode: 400,
    });
  }
  if (bytes.length > MAX_PRESENTATION_BYTES) {
    await recordSafely(recordEvent, "ai.chat.presentation.validation_failed", "FAILURE", {
      fileName, sizeBytes: bytes.length, code: "CHAT_PRESENTATION_TOO_LARGE",
    });
    throw Object.assign(new Error("A presentation must be 15 MB or smaller."), {
      code: "CHAT_PRESENTATION_TOO_LARGE", statusCode: 413,
    });
  }

  const presentation = { fileName, mimeType, bytes, sizeBytes: bytes.length };
  await recordSafely(recordEvent, "ai.chat.presentation.received", "SUCCESS", {
    inputType: "presentation", fileName, sizeBytes: bytes.length, mimeType: presentation.mimeType,
  });
  await recordSafely(recordEvent, "ai.chat.presentation.validated", "SUCCESS", {
    inputType: "presentation", fileName, sizeBytes: bytes.length,
  });
  return presentation;
}

export async function extractChatPresentation({
  presentation,
  images = [],
  totalImageBytes = 0,
  totalExtractedChars = 0,
  totalOtherAttachmentBytes = 0,
  maxImages = 20,
  maxImageBytes = 5 * 1024 * 1024,
  maxTotalImageBytes = 40 * 1024 * 1024,
  maxTotalAttachmentBytes = 40 * 1024 * 1024,
  recordEvent = async () => {},
  extractContent = extractPresentationPptx,
} = {}) {
  if (!presentation) return { presentation: null, images, totalImageBytes, totalExtractedChars };

  await recordSafely(recordEvent, "ai.chat.presentation.extraction_started", "STARTED", {
    fileName: presentation.fileName, sizeBytes: presentation.sizeBytes,
  });

  try {
    const extracted = extractContent(presentation.bytes);
    if (totalExtractedChars + extracted.text.length > MAX_EXTRACTED_CHARS) {
      throw Object.assign(new Error("Combined extracted file text exceeds the 100,000 character limit."), {
        code: "CHAT_PRESENTATION_TEXT_TOO_LARGE", statusCode: 413,
      });
    }

    totalExtractedChars += extracted.text.length;
    presentation.text = extracted.text;
    presentation.metrics = extracted;

    const availableImageSlots = Math.max(0, maxImages - images.length);
    const acceptedPresentationImages = extracted.images.slice(0, availableImageSlots);
    const omittedPresentationImages = extracted.images.length - acceptedPresentationImages.length;
    for (const [imageIndex, embeddedImage] of acceptedPresentationImages.entries()) {
      if (embeddedImage.sizeBytes > maxImageBytes || totalImageBytes + embeddedImage.sizeBytes > maxTotalImageBytes) {
        extracted.skippedImageCount += 1;
        continue;
      }
      totalImageBytes += embeddedImage.sizeBytes;
      images.push({ ...embeddedImage, source: "presentation", slideImageIndex: imageIndex + 1 });
      await recordSafely(recordEvent, "ai.chat.presentation.image_extracted", "SUCCESS", {
        fileName: presentation.fileName,
        imageIndex: imageIndex + 1,
        slideNumber: embeddedImage.slideNumber,
        altText: embeddedImage.altText || null,
        imageFileName: embeddedImage.fileName,
        mimeType: embeddedImage.mimeType,
        sizeBytes: embeddedImage.sizeBytes,
      });
    }
    extracted.skippedImageCount += omittedPresentationImages;

    const presentationImageManifest = images
      .filter((item) => item.source === "presentation")
      .map((item, index) => "Slide " + item.slideNumber + ": embedded image " + (index + 1) + (item.altText ? " (description: " + item.altText + ")" : "") + ".")
      .join("\n");
    if (presentationImageManifest) {
      const manifestSection = "\n\n===== SLIDE IMAGE REFERENCES =====\n" + presentationImageManifest;
      if (presentation.text.length + manifestSection.length > MAX_EXTRACTED_CHARS) {
        throw Object.assign(new Error("Presentation text and image references exceed the 100,000 character limit."), {
          code: "CHAT_PRESENTATION_TEXT_TOO_LARGE", statusCode: 413,
        });
      }
      presentation.text += manifestSection;
    }

    if (totalImageBytes + totalOtherAttachmentBytes + presentation.sizeBytes > maxTotalAttachmentBytes) {
      throw Object.assign(new Error("PPTX images and all other attachments together exceed the 40 MB limit."), {
        code: "CHAT_ATTACHMENTS_TOTAL_TOO_LARGE", statusCode: 413,
      });
    }

    presentation.metrics = {
      ...extracted,
      extractedImageCount: images.filter((item) => item.source === "presentation").length,
    };
    await recordSafely(recordEvent, "ai.chat.presentation.extracted", "SUCCESS", {
      fileName: presentation.fileName,
      slideCount: extracted.slideCount,
      notesCount: extracted.notesCount,
      mediaCount: extracted.mediaCount,
      extractedImageCount: images.filter((item) => item.source === "presentation").length,
      skippedImageCount: extracted.skippedImageCount,
      extractedImageBytes: extracted.extractedImageBytes,
      expandedBytes: extracted.expandedBytes,
      extractedCharacters: extracted.extractedCharacters,
    });
    return { presentation, images, totalImageBytes, totalExtractedChars };
  } catch (error) {
    await recordSafely(recordEvent, "ai.chat.presentation.extraction_failed", "FAILURE", {
      fileName: presentation.fileName,
      code: error?.code || "CHAT_PRESENTATION_EXTRACTION_FAILED",
    });
    throw Object.assign(error, { code: error?.code || "CHAT_PRESENTATION_EXTRACTION_FAILED" });
  }
}
