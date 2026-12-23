import { parseVideoInput } from "../infrastructure/chat-parsers/mediaInputParser.js";

const MAX_VIDEO_BYTES = 10 * 1024 * 1024;

async function recordSafely(recordEvent, action, outcome, details = {}) {
  try { await recordEvent(action, outcome, details); }
  catch { /* video audit must never interrupt Chat AI */ }
}

export async function processChatVideo({
  rawVideo,
  recordEvent = async () => {},
  parseInput = parseVideoInput,
  canAnalyze = true,
} = {}) {
  if (rawVideo === undefined) return null;

  const parsedInput = parseInput(rawVideo);
  const { fileName, parsed } = parsedInput;
  if (!parsed || !canAnalyze) {
    await recordSafely(recordEvent, "ai.chat.video.validation_failed", "FAILURE", {
      fileName, code: "CHAT_VIDEO_TYPE_INVALID",
    });
    throw Object.assign(new Error("Upload a supported MP4, WEBM, MOV, AVI or MKV video."), {
      code: "CHAT_VIDEO_TYPE_INVALID", statusCode: 400,
    });
  }

  const { mimeType, encoded, bytes, isBase64Valid, signatureValid } = parsed;
  if (!bytes.length || !isBase64Valid || !signatureValid) {
    await recordSafely(recordEvent, "ai.chat.video.validation_failed", "FAILURE", {
      fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_VIDEO_SIGNATURE_INVALID",
    });
    throw Object.assign(new Error("Video content does not match its declared file type."), {
      code: "CHAT_VIDEO_SIGNATURE_INVALID", statusCode: 400,
    });
  }

  if (bytes.length > MAX_VIDEO_BYTES) {
    await recordSafely(recordEvent, "ai.chat.video.validation_failed", "FAILURE", {
      fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_VIDEO_TOO_LARGE",
    });
    throw Object.assign(new Error("A video must be 10 MB or smaller."), {
      code: "CHAT_VIDEO_TOO_LARGE", statusCode: 413,
    });
  }

  const video = { fileName, mimeType, data: encoded, sizeBytes: bytes.length };
  await recordSafely(recordEvent, "ai.chat.video.received", "SUCCESS", {
    inputType: "video", fileName, mimeType, sizeBytes: bytes.length,
  });
  await recordSafely(recordEvent, "ai.chat.video.validated", "SUCCESS", {
    inputType: "video", fileName, mimeType, sizeBytes: bytes.length,
  });
  return video;
}
