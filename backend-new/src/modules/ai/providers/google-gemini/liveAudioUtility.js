import { GoogleGenAI } from "@google/genai";
import { createSetup as createNativeAudioDialogSetup } from "./models/gemini-2-5-flash-native-audio-dialog/setup.js";
import { createSetup as createLiveTranscriptionSetup } from "./models/gemini-3-5-transcribe-live/setup.js";

const AUDIO_MIME_TYPES = new Set([
  "audio/pcm", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg",
  "audio/mpeg", "audio/mp3", "audio/aac", "audio/flac", "audio/mp4",
]);
const VIDEO_MIME_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const MAX_REALTIME_CHUNK_BYTES = 1024 * 1024;

function createLiveAudioError(message, code, statusCode = 400, cause) {
  return Object.assign(new Error(message, cause ? { cause } : undefined), { code, statusCode });
}

function decodePayload(data, mimeType, allowedTypes, label) {
  if (typeof data !== "string" || !data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    throw createLiveAudioError(`${label} data must be valid base64.`, "GEMINI_LIVE_INVALID_MEDIA");
  }
  if (typeof mimeType !== "string" || !allowedTypes.has(mimeType.toLowerCase().split(";")[0].trim())) {
    throw createLiveAudioError(`${label} MIME type is not supported.`, "GEMINI_LIVE_UNSUPPORTED_MEDIA", 415);
  }
  const buffer = Buffer.from(data, "base64");
  if (!buffer.length || buffer.toString("base64").replace(/=+$/, "") !== data.replace(/=+$/, "")) {
    throw createLiveAudioError(`${label} data is not valid base64.`, "GEMINI_LIVE_INVALID_MEDIA");
  }
  if (buffer.length > MAX_REALTIME_CHUNK_BYTES) {
    throw createLiveAudioError("Realtime media chunks must not exceed 1 MiB. Send smaller streaming chunks.", "GEMINI_LIVE_CHUNK_TOO_LARGE", 413);
  }
}

function wrapSession(session, { modelKey, mode } = {}) {
  if (!session || typeof session.sendRealtimeInput !== "function" || typeof session.close !== "function") {
    throw createLiveAudioError("Google Gemini returned an invalid Live session.", "GEMINI_LIVE_INVALID_SESSION", 502);
  }
  let closed = false;
  const ensureOpen = () => {
    if (closed) throw createLiveAudioError("The Gemini Live session is already closed.", "GEMINI_LIVE_SESSION_CLOSED", 409);
  };
  return Object.freeze({
    modelKey,
    mode,
    sendAudio({ data, mimeType } = {}) {
      ensureOpen();
      decodePayload(data, mimeType, AUDIO_MIME_TYPES, "Audio");
      return session.sendRealtimeInput({ audio: { data, mimeType } });
    },
    sendText(text) {
      ensureOpen();
      if (typeof text !== "string" || !text.trim()) throw createLiveAudioError("Text input must not be empty.", "GEMINI_LIVE_TEXT_REQUIRED");
      if (text.length > 16_000) throw createLiveAudioError("Realtime text input must not exceed 16,000 characters.", "GEMINI_LIVE_TEXT_TOO_LARGE", 413);
      return session.sendRealtimeInput({ text });
    },
    sendVideoFrame({ data, mimeType } = {}) {
      ensureOpen();
      decodePayload(data, mimeType, VIDEO_MIME_TYPES, "Video frame");
      return session.sendRealtimeInput({ video: { data, mimeType } });
    },
    endAudio() {
      ensureOpen();
      return session.sendRealtimeInput({ audioStreamEnd: true });
    },
    sendClientContent(content) {
      ensureOpen();
      if (typeof session.sendClientContent !== "function") {
        throw createLiveAudioError("This Live session does not support client content.", "GEMINI_LIVE_METHOD_UNSUPPORTED", 501);
      }
      return session.sendClientContent(content);
    },
    async close() {
      if (closed) return;
      closed = true;
      await session.close();
    },
    get closed() { return closed; },
  });
}

/**
 * Gemini Live utilities for realtime voice conversation and streaming transcription.
 * The caller owns transport, callbacks, session lifetime, and user authorization.
 * No local model installation or Main AI provider substitution is performed.
 */
export function createGeminiLiveAudioUtility({
  env = process.env,
  credentialResolver = null,
  GeminiClient = GoogleGenAI,
  nativeAudioDialogSetup,
  liveTranscriptionSetup,
} = {}) {
  const sharedOptions = { env, credentialResolver, GeminiClient };
  const conversationSetup = nativeAudioDialogSetup ?? createNativeAudioDialogSetup(sharedOptions);
  const transcriptionSetup = liveTranscriptionSetup ?? createLiveTranscriptionSetup(sharedOptions);

  if (typeof conversationSetup?.connectLive !== "function" || typeof transcriptionSetup?.connectLive !== "function") {
    throw new TypeError("Gemini Live model setups must expose connectLive().");
  }

  return Object.freeze({
    getStatus() {
      const conversation = conversationSetup.getStatus?.() ?? {};
      const transcription = transcriptionSetup.getStatus?.() ?? {};
      return Object.freeze({
        provider: "Google Gemini",
        providerId: "google-gemini",
        capabilities: Object.freeze({
          realtimeVoiceConversation: Object.freeze({
            modelKey: "gemini-2-5-flash-native-audio-dialog",
            configured: Boolean(conversation.configured),
            available: Boolean(conversation.available),
          }),
          realtimeTranscription: Object.freeze({
            modelKey: "gemini-3-5-transcribe-live",
            configured: Boolean(transcription.configured),
            available: Boolean(transcription.available),
          }),
        }),
      });
    },

    async connectConversation({ callbacks = {}, config = {} } = {}) {
      const liveConfig = {
        responseModalities: ["AUDIO"],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        ...config,
      };
      try {
        const session = await conversationSetup.connectLive({ callbacks, config: liveConfig });
        return wrapSession(session, { modelKey: "gemini-2-5-flash-native-audio-dialog", mode: "conversation" });
      } catch (error) {
        if (error?.code && error?.statusCode) throw error;
        throw createLiveAudioError(error?.message || "Gemini realtime voice conversation could not be started.", error?.code || "GEMINI_LIVE_CONNECT_FAILED", 502, error);
      }
    },

    async connectTranscription({ callbacks = {}, config = {} } = {}) {
      const liveConfig = {
        responseModalities: ["TEXT"],
        inputAudioTranscription: {},
        ...config,
      };
      try {
        const session = await transcriptionSetup.connectLive({ callbacks, config: liveConfig });
        return wrapSession(session, { modelKey: "gemini-3-5-transcribe-live", mode: "transcription" });
      } catch (error) {
        if (error?.code && error?.statusCode) throw error;
        throw createLiveAudioError(error?.message || "Gemini realtime transcription could not be started.", error?.code || "GEMINI_LIVE_CONNECT_FAILED", 502, error);
      }
    },
  });
}

export default createGeminiLiveAudioUtility;
