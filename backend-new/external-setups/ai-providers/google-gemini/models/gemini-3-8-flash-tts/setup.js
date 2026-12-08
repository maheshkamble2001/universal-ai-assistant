const INTERACTIONS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODEL_ID = "gemini-3.8-flash-tts";
const DEFAULT_VOICE = "Kore";
const DEFAULT_TIMEOUT_MS = 90_000;
const MAX_TEXT_LENGTH = 8_000;

function createTtsError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

function readApiKey(env) {
  return [
    env.GEMINI_API_KEY,
    env.GOOGLE_API_KEY,
    env.GOOGLE_GENAI_API_KEY,
  ].map((value) => String(value ?? "").trim()).find(Boolean) ?? null;
}

function extractAudio(payload) {
  const outputAudio = payload?.output_audio;
  const audioPart = (payload?.steps ?? [])
    .filter((step) => step?.type === "model_output")
    .flatMap((step) => step?.content ?? [])
    .filter((part) => part?.type === "audio" && typeof part?.data === "string")
    .at(-1);

  const data = outputAudio?.data ?? audioPart?.data;
  if (typeof data !== "string" || !data.length) return null;

  const audioBuffer = Buffer.from(data, "base64");
  if (!audioBuffer.length) return null;

  return {
    audioBase64: data,
    audioBuffer,
    mimeType: outputAudio?.mime_type ?? audioPart?.mime_type ?? "audio/wav",
  };
}

function mapProviderError(statusCode, providerStatus) {
  if (statusCode === 401) {
    return ["Gemini API authentication failed. Check the configured AI Studio API key.", providerStatus || "GEMINI_API_UNAUTHENTICATED"];
  }
  if (statusCode === 403) {
    return ["Gemini API rejected this key or its access to the requested model.", providerStatus || "GEMINI_API_PERMISSION_DENIED"];
  }
  if (statusCode === 404) {
    return ["Gemini TTS model or API endpoint was not found for this API key.", providerStatus || "GEMINI_TTS_MODEL_NOT_FOUND"];
  }
  if (statusCode === 429) {
    return ["Gemini TTS quota or rate limit was exceeded.", providerStatus || "GEMINI_TTS_RATE_LIMITED"];
  }
  if (statusCode >= 500) {
    return ["Google Gemini TTS service returned a server error.", providerStatus || "GEMINI_TTS_SERVER_ERROR"];
  }
  return ["Gemini TTS request was rejected. Check the request configuration and model access.", providerStatus || "GEMINI_TTS_REQUEST_FAILED"];
}

export const GEMINI_3_8_FLASH_TTS_MODEL_ID = MODEL_ID;
export const GEMINI_3_8_FLASH_TTS_DEFAULT_VOICE = DEFAULT_VOICE;

export function createGemini38FlashTtsSetup({
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl must be a function.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  const apiKey = readApiKey(env);
  const voice = String(env.GEMINI_3_8_FLASH_TTS_VOICE ?? DEFAULT_VOICE).trim() || DEFAULT_VOICE;

  async function generateSpeech({
    text,
    voiceName = voice,
    style,
    signal: externalSignal,
  } = {}) {
    if (!apiKey) {
      throw createTtsError(
        "Gemini TTS is not configured. Add GEMINI_API_KEY to backend-new environment.",
        "GEMINI_API_KEY_MISSING",
        503,
      );
    }
    if (typeof text !== "string" || !text.trim()) {
      throw createTtsError("text is required.", "GEMINI_TTS_TEXT_REQUIRED", 400);
    }
    if (text.trim().length > MAX_TEXT_LENGTH) {
      throw createTtsError(
        `text must be ${MAX_TEXT_LENGTH.toLocaleString("en-US")} characters or fewer.`,
        "GEMINI_TTS_TEXT_TOO_LONG",
        400,
      );
    }
    if (typeof voiceName !== "string" || !voiceName.trim()) {
      throw createTtsError("voiceName must be a non-empty string.", "GEMINI_TTS_INVALID_VOICE", 400);
    }
    if (style !== undefined && (typeof style !== "string" || style.length > 1_000)) {
      throw createTtsError("style must be a string of 1,000 characters or fewer.", "GEMINI_TTS_INVALID_STYLE", 400);
    }

    const controller = new AbortController();
    const abortFromCaller = () => controller.abort(externalSignal?.reason);
    if (externalSignal?.aborted) abortFromCaller();
    else externalSignal?.addEventListener("abort", abortFromCaller, { once: true });

    let timeoutHandle;
    try {
      const timeout = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          controller.abort();
          reject(createTtsError("Gemini 3.8 Flash TTS request timed out.", "GEMINI_TTS_TIMEOUT", 504));
        }, timeoutMs);
      });

      const content = {
        type: "text",
        text: text.trim(),
      };
      if (style?.trim()) {
        content.annotations = [{
          type: "speech_metadata",
          style: style.trim(),
        }];
      }

      const request = (async () => {
        const response = await fetchImpl(INTERACTIONS_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            model: MODEL_ID,
            input: [{
              type: "user_input",
              content: [content],
            }],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [{ voice: voiceName.trim() }],
            },
          }),
          signal: controller.signal,
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const [message, code] = mapProviderError(
            response.status,
            payload?.error?.status,
          );
          throw createTtsError(message, code, response.status);
        }

        const audio = extractAudio(payload);
        if (!audio) {
          throw createTtsError(
            "Google Gemini returned no audio data for the TTS request.",
            "GEMINI_TTS_EMPTY_AUDIO",
            502,
          );
        }

        return Object.freeze({
          provider: "Google Gemini",
          providerId: "google-gemini",
          model: MODEL_ID,
          voiceName: voiceName.trim(),
          mimeType: audio.mimeType,
          audioBase64: audio.audioBase64,
          audioBuffer: audio.audioBuffer,
          finishReason: null,
          usage: payload.usage ?? payload.usageMetadata ?? null,
        });
      })();

      return await Promise.race([request, timeout]);
    } catch (error) {
      if (error?.code && error?.statusCode) throw error;
      if (error?.name === "AbortError" || controller.signal.aborted) {
        throw createTtsError("Gemini 3.8 Flash TTS request was aborted or timed out.", "GEMINI_TTS_TIMEOUT", 504, error);
      }
      throw createTtsError("Gemini 3.8 Flash TTS request could not be completed.", "GEMINI_TTS_REQUEST_FAILED", 502, error);
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
  }

  return Object.freeze({
    getStatus() {
      return Object.freeze({
        provider: "Google Gemini",
        providerId: "google-gemini",
        model: MODEL_ID,
        configured: Boolean(apiKey),
        credentialSource: apiKey ? "environment" : null,
        defaultVoice: voice,
        api: "Gemini Developer API",
        apiVersion: "v1beta",
        capability: "text-to-speech",
      });
    },

    generateSpeech,

    async testConnection() {
      const result = await generateSpeech({
        text: "Gemini 3.8 Flash text to speech connection test.",
      });
      return Object.freeze({
        connected: true,
        provider: result.provider,
        model: result.model,
        voiceName: result.voiceName,
        mimeType: result.mimeType,
        audioBytes: result.audioBuffer.length,
      });
    },
  });
}

export default createGemini38FlashTtsSetup;
