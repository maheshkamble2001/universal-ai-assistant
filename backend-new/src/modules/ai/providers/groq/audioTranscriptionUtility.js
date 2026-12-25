import { createGroqClient, resolveGroqApiKey } from "./client/createGroqClient.js";

const DEFAULT_MODEL = "whisper-large-v3";
const ALLOWED_MODELS = new Set(["whisper-large-v3", "whisper-large-v3-turbo"]);
const SUPPORTED_AUDIO_MIME_TYPES = new Set([
  "audio/flac", "audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav",
  "audio/webm", "audio/x-wav", "audio/aac", "audio/mpga",
]);

function createAudioError(message, code, statusCode, cause) {
  return Object.assign(new Error(message, cause ? { cause } : undefined), { code, statusCode });
}

function normalizeGroqAudioError(error) {
  if (error?.code && error?.statusCode) return error;
  const status = Number(error?.status ?? error?.statusCode);
  if (error?.name === "AbortError" || error?.name === "TimeoutError") {
    return createAudioError("Groq audio transcription timed out. Please try again.", "AI_AUDIO_TIMEOUT", 504, error);
  }
  if (status === 400 || status === 413) {
    return createAudioError("Groq rejected this audio file. Check its format and size.", "AI_AUDIO_INVALID", 400, error);
  }
  if (status === 401 || status === 403) {
    return createAudioError("Groq access was denied. Check the Groq provider credentials.", "AI_AUDIO_ACCESS_DENIED", 502, error);
  }
  if (status === 429) {
    return createAudioError("Groq audio transcription rate limit or quota was reached. Please retry later.", "AI_AUDIO_RATE_LIMITED", 503, error);
  }
  if (status >= 500) {
    return createAudioError("Groq audio transcription is temporarily unavailable.", "AI_AUDIO_PROVIDER_UNAVAILABLE", 503, error);
  }
  return createAudioError("Groq could not transcribe this audio.", "AI_AUDIO_TRANSCRIPTION_FAILED", 502, error);
}

async function resolveGroqClient({ client, env, credentialResolver, GroqClient }) {
  if (client) return client;
  let apiKey = resolveGroqApiKey(env);
  if (credentialResolver) {
    try {
      const credential = await credentialResolver.resolve("groq", ["GROQ_API_KEY"]);
      apiKey = credential?.value || "";
    } catch (error) {
      throw createAudioError("Groq transcription credentials could not be loaded from Provider Management.", "AI_AUDIO_CREDENTIAL_UNAVAILABLE", 503, error);
    }
  }
  if (!apiKey) {
    throw createAudioError("Groq audio transcription is not configured. Add the Groq API key in Provider Management.", "AI_AUDIO_PROVIDER_NOT_CONFIGURED", 503);
  }
  return createGroqClient({ apiKey, ...(GroqClient ? { GroqClient } : {}) });
}

/**
 * Dedicated Groq Whisper utility for Chat audio transcription.
 * It deliberately does not fall back to another provider when Groq is unavailable.
 */
export function createGroqAudioTranscriptionUtility({
  env = process.env,
  client = null,
  GroqClient,
  credentialResolver = null,
  model = DEFAULT_MODEL,
  timeoutMs = 90_000,
  onRateLimitHeaders = null,
} = {}) {
  if (!ALLOWED_MODELS.has(model)) {
    throw new TypeError("model must be whisper-large-v3 or whisper-large-v3-turbo.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new TypeError("timeoutMs must be a positive number.");

  let sharedClient = client;
  return Object.freeze({
    model,
    async transcribe({ data, mimeType, fileName = "audio-upload", responseLanguage = "auto" } = {}) {
      if (typeof data !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || !mimeType) {
        throw createAudioError("Audio input is invalid.", "AI_AUDIO_INVALID", 400);
      }
      if (!SUPPORTED_AUDIO_MIME_TYPES.has(String(mimeType).toLowerCase())) {
        throw createAudioError("This audio format is not supported by Groq Whisper.", "AI_AUDIO_FORMAT_UNSUPPORTED", 415);
      }
      const bytes = Buffer.from(data, "base64");
      if (!bytes.length || bytes.toString("base64").replace(/=+$/, "") !== data.replace(/=+$/, "")) {
        throw createAudioError("Audio input is not valid base64 data.", "AI_AUDIO_INVALID", 400);
      }
      if (typeof File !== "function") {
        throw createAudioError("The Node.js runtime must provide the File API for Groq audio uploads.", "AI_AUDIO_RUNTIME_UNSUPPORTED", 500);
      }

      try {
        sharedClient ||= await resolveGroqClient({ client, env, credentialResolver, GroqClient });
        const file = new File([bytes], String(fileName || "audio-upload").slice(0, 180), { type: mimeType });
        const options = {
          model,
          file,
          response_format: "json",
          temperature: 0,
          ...(responseLanguage && responseLanguage !== "auto" ? { language: responseLanguage } : {}),
        };
        let request = sharedClient.audio.transcriptions.create(options, { timeout: timeoutMs });
        let response;
        if (request && typeof request.withResponse === "function") {
          const result = await request.withResponse();
          response = result?.data;
          if (typeof onRateLimitHeaders === "function") {
            try { await onRateLimitHeaders(result?.response?.headers, { modelKey: model, operation: "audio-transcription" }); } catch { /* telemetry must not interrupt transcription */ }
          }
        } else {
          response = await request;
        }
        const transcript = typeof response?.text === "string" ? response.text.trim() : "";
        if (!transcript) throw createAudioError("No intelligible speech was detected in the audio.", "AI_AUDIO_NO_SPEECH", 422);
        if (transcript.length > 100_000) throw createAudioError("Audio transcription exceeds the 100,000 character limit.", "AI_AUDIO_TRANSCRIPT_TOO_LARGE", 413);
        return Object.freeze({ transcript, provider: "Groq", model });
      } catch (error) {
        if (error?.code && error?.statusCode) throw error;
        throw normalizeGroqAudioError(error);
      }
    },

    async translate({ data, mimeType, fileName = "audio-upload" } = {}) {
      if (model !== "whisper-large-v3") {
        throw createAudioError("Groq Whisper Large V3 Turbo supports transcription only; audio translation requires whisper-large-v3.", "AI_AUDIO_TRANSLATION_MODEL_UNSUPPORTED", 400);
      }
      if (typeof data !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || !mimeType) {
        throw createAudioError("Audio input is invalid.", "AI_AUDIO_INVALID", 400);
      }
      if (!SUPPORTED_AUDIO_MIME_TYPES.has(String(mimeType).toLowerCase())) {
        throw createAudioError("This audio format is not supported by Groq Whisper.", "AI_AUDIO_FORMAT_UNSUPPORTED", 415);
      }
      const bytes = Buffer.from(data, "base64");
      if (!bytes.length || bytes.toString("base64").replace(/=+$/, "") !== data.replace(/=+$/, "")) {
        throw createAudioError("Audio input is not valid base64 data.", "AI_AUDIO_INVALID", 400);
      }
      if (typeof File !== "function") {
        throw createAudioError("The Node.js runtime must provide the File API for Groq audio uploads.", "AI_AUDIO_RUNTIME_UNSUPPORTED", 500);
      }
      try {
        sharedClient ||= await resolveGroqClient({ client, env, credentialResolver, GroqClient });
        const file = new File([bytes], String(fileName || "audio-upload").slice(0, 180), { type: mimeType });
        const request = sharedClient.audio.translations.create({
          model: "whisper-large-v3",
          file,
          response_format: "json",
          temperature: 0,
        }, { timeout: timeoutMs });
        let response;
        if (request && typeof request.withResponse === "function") {
          const result = await request.withResponse();
          response = result?.data;
          if (typeof onRateLimitHeaders === "function") {
            try { await onRateLimitHeaders(result?.response?.headers, { modelKey: "whisper-large-v3", operation: "audio-translation" }); } catch { /* telemetry must not interrupt translation */ }
          }
        } else {
          response = await request;
        }
        const transcript = typeof response?.text === "string" ? response.text.trim() : "";
        if (!transcript) throw createAudioError("No intelligible speech was detected for translation.", "AI_AUDIO_NO_SPEECH", 422);
        if (transcript.length > 100_000) throw createAudioError("Audio translation exceeds the 100,000 character limit.", "AI_AUDIO_TRANSCRIPT_TOO_LARGE", 413);
        return Object.freeze({ transcript, translatedLanguage: "en", provider: "Groq", model: "whisper-large-v3" });
      } catch (error) {
        if (error?.code && error?.statusCode) throw error;
        throw normalizeGroqAudioError(error);
      }
    },
  });
}
