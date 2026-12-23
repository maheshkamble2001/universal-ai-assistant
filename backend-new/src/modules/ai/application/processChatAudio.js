import { parseAudioInput } from "../infrastructure/chat-parsers/mediaInputParser.js";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

async function recordSafely(recordEvent, action, outcome, details = {}) {
  try { await recordEvent(action, outcome, details); }
  catch { /* audio audit must never interrupt Chat AI */ }
}

export async function processChatAudio({
  rawAudio,
  recordEvent = async () => {},
  parseInput = parseAudioInput,
  canTranscribe = true,
} = {}) {
  if (rawAudio === undefined) return null;

  const parsedInput = parseInput(rawAudio);
  const { fileName, parsed } = parsedInput;
  if (!parsed || !canTranscribe) {
    await recordSafely(recordEvent, "ai.chat.audio.validation_failed", "FAILURE", {
      fileName, code: "CHAT_AUDIO_TYPE_INVALID",
    });
    throw Object.assign(new Error("Upload a supported audio file: WEBM, MP4, MP3, WAV, OGG, AAC or FLAC."), {
      code: "CHAT_AUDIO_TYPE_INVALID", statusCode: 400,
    });
  }

  const { mimeType, encoded, bytes, isBase64Valid, signatureValid } = parsed;
  if (!bytes.length || !isBase64Valid || !signatureValid) {
    await recordSafely(recordEvent, "ai.chat.audio.validation_failed", "FAILURE", {
      fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_AUDIO_SIGNATURE_INVALID",
    });
    throw Object.assign(new Error("The audio file is invalid or its file content does not match its format."), {
      code: "CHAT_AUDIO_SIGNATURE_INVALID", statusCode: 400,
    });
  }

  if (bytes.length > MAX_AUDIO_BYTES) {
    await recordSafely(recordEvent, "ai.chat.audio.validation_failed", "FAILURE", {
      fileName, mimeType, sizeBytes: bytes.length, code: "CHAT_AUDIO_TOO_LARGE",
    });
    throw Object.assign(new Error("An audio file must be 10 MB or smaller."), {
      code: "CHAT_AUDIO_TOO_LARGE", statusCode: 413,
    });
  }

  const audio = { fileName, mimeType, data: encoded, sizeBytes: bytes.length };
  await recordSafely(recordEvent, "ai.chat.audio.received", "SUCCESS", {
    inputType: "audio", fileName, mimeType, sizeBytes: bytes.length,
  });
  await recordSafely(recordEvent, "ai.chat.audio.validated", "SUCCESS", {
    inputType: "audio", fileName, mimeType, sizeBytes: bytes.length,
  });
  return audio;
}
