const API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const MODEL_ID = "gemini-3.8-flash-lite-tts";
const DEFAULT_VOICE = "Kore";
const DEFAULT_TIMEOUT_MS = 90_000;
const MAX_TEXT_LENGTH = 8_000;

function createTtsError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

function resolveApiKey(env) {
  return [env.GEMINI_API_KEY, env.GOOGLE_API_KEY, env.GOOGLE_GENAI_API_KEY]
    .map((value) => String(value ?? "").trim())
    .find(Boolean) ?? null;
}

function extractAudio(payload) {
  const candidate = payload?.candidates?.[0];
  const part = candidate?.content?.parts?.find((item) =>
    typeof item?.inlineData?.data === "string" && item.inlineData.data.length > 0
  );
  if (!part) return null;

  const audioBase64 = part.inlineData.data;
  const audioBuffer = Buffer.from(audioBase64, "base64");
  if (!audioBuffer.length) return null;

  return {
    audioBase64,
    audioBuffer,
    mimeType: part.inlineData.mimeType || "audio/wav",
    finishReason: candidate.finishReason ?? null,
  };
}

export const GEMINI_3_8_FLASH_LITE_TTS_MODEL_ID = MODEL_ID;
export const GEMINI_3_8_FLASH_LITE_TTS_DEFAULT_VOICE = DEFAULT_VOICE;

export function createGemini38FlashLiteTtsSetup({
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function.");
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  const apiKey = resolveApiKey(env);
  const voice = String(env.GEMINI_3_8_FLASH_LITE_TTS_VOICE ?? DEFAULT_VOICE).trim() || DEFAULT_VOICE;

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
    if (style !== undefined && (typeof style !== "string" || style.length > 1000)) {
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
          reject(createTtsError("Gemini TTS request timed out.", "GEMINI_TTS_TIMEOUT", 504));
        }, timeoutMs);
      });

      const request = (async () => {
        const spokenPrompt = style?.trim() ? `${style.trim()}\n\n${text.trim()}` : text.trim();
        const textPart = { text: spokenPrompt };

        const response = await fetchImpl(
          `${API_BASE_URL}/models/${MODEL_ID}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [textPart] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: voiceName.trim() },
                  },
                },
              },
            }),
            signal: controller.signal,
          },
        );

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const providerMessage = payload?.error?.message || "Google Gemini TTS request failed.";
          const providerCode = payload?.error?.status || "GEMINI_TTS_REQUEST_FAILED";
          throw createTtsError(providerMessage, providerCode, response.status);
        }

        const audio = extractAudio(payload);
        if (!audio) {
          throw createTtsError(
            payload?.promptFeedback?.blockReason
              ? "Google Gemini blocked the TTS prompt."
              : "Google Gemini returned no audio data.",
            payload?.promptFeedback?.blockReason ? "GEMINI_TTS_PROMPT_BLOCKED" : "GEMINI_TTS_EMPTY_AUDIO",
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
          finishReason: audio.finishReason,
          usage: payload.usageMetadata ?? null,
        });
      })();

      return await Promise.race([request, timeout]);
    } catch (error) {
      if (error?.code && error?.statusCode) throw error;
      if (error?.name === "AbortError" || controller.signal.aborted) {
        throw createTtsError("Gemini TTS request was aborted or timed out.", "GEMINI_TTS_TIMEOUT", 504, error);
      }
      throw createTtsError("Gemini TTS request could not be completed.", "GEMINI_TTS_REQUEST_FAILED", 502, error);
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
        capability: "text-to-speech",
      });
    },

    generateSpeech,

    async testConnection() {
      const result = await generateSpeech({
        text: "Gemini text to speech connection test.",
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

export default createGemini38FlashLiteTtsSetup;
