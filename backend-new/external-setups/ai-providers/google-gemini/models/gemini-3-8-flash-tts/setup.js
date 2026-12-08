import { GoogleGenAI } from "@google/genai";

const MODEL_ID = "gemini-3.8-flash-tts";
const DEFAULT_VOICE = "Kore";
const DEFAULT_LOCATION = "global";
const DEFAULT_TIMEOUT_MS = 90_000;
const MAX_TEXT_LENGTH = 8_000;

function createTtsError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

function readProjectId(env) {
  return [
    env.GOOGLE_CLOUD_PROJECT,
    env.GCP_PROJECT_ID,
    env.GCLOUD_PROJECT,
  ].map((value) => String(value ?? "").trim()).find(Boolean) ?? null;
}

function extractAudio(response) {
  const candidate = response?.candidates?.[0];
  const part = candidate?.content?.parts?.find((item) => {
    const data = item?.inlineData?.data;
    return (typeof data === "string" && data.length > 0) ||
      (Buffer.isBuffer(data) && data.length > 0) ||
      (data instanceof Uint8Array && data.length > 0);
  });

  if (!part) return null;

  const data = part.inlineData.data;
  const audioBuffer = Buffer.isBuffer(data)
    ? Buffer.from(data)
    : data instanceof Uint8Array
      ? Buffer.from(data)
      : Buffer.from(data, "base64");

  if (!audioBuffer.length) return null;

  return {
    audioBuffer,
    audioBase64: audioBuffer.toString("base64"),
    mimeType: part.inlineData.mimeType || "audio/wav",
    finishReason: candidate.finishReason ?? null,
  };
}

export const GEMINI_3_8_FLASH_TTS_MODEL_ID = MODEL_ID;
export const GEMINI_3_8_FLASH_TTS_DEFAULT_VOICE = DEFAULT_VOICE;

export function createGemini38FlashTtsSetup({
  env = process.env,
  clientFactory = (options) => new GoogleGenAI(options),
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (typeof clientFactory !== "function") {
    throw new TypeError("clientFactory must be a function.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  const projectId = readProjectId(env);
  const location = String(env.GOOGLE_CLOUD_LOCATION ?? DEFAULT_LOCATION).trim() || DEFAULT_LOCATION;
  const voice = String(env.GEMINI_3_8_FLASH_TTS_VOICE ?? DEFAULT_VOICE).trim() || DEFAULT_VOICE;

  function createClient() {
    if (!projectId) {
      throw createTtsError(
        "Gemini 3.8 Flash TTS is not configured. Set GOOGLE_CLOUD_PROJECT and configure Google Cloud ADC.",
        "GEMINI_TTS_PROJECT_ID_MISSING",
        503,
      );
    }

    try {
      return clientFactory({
        vertexai: true,
        project: projectId,
        location,
        apiVersion: "v1",
        httpOptions: { timeout: timeoutMs },
        httpOptions: { timeout: timeoutMs },
      });
    } catch (cause) {
      throw createTtsError(
        "Google Cloud Gemini Enterprise client could not be initialized.",
        "GEMINI_TTS_CLIENT_INIT_FAILED",
        503,
        cause,
      );
    }
  }

  async function generateSpeech({
    text,
    voiceName = voice,
    style,
  } = {}) {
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

    const client = createClient();
    const part = { text: text.trim() };
    if (style?.trim()) part.speechMetadata = { style: style.trim() };

    let timeoutHandle;
    try {
      const timeout = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(createTtsError("Gemini 3.8 Flash TTS request timed out.", "GEMINI_TTS_TIMEOUT", 504));
        }, timeoutMs);
      });

      const request = client.models.generateContent({
        model: MODEL_ID,
        contents: [{ role: "user", parts: [part] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { voice: voiceName.trim() },
          },
        },
      });

      const response = await Promise.race([request, timeout]);
      const audio = extractAudio(response);
      if (!audio) {
        throw createTtsError(
          response?.promptFeedback?.blockReason
            ? "Google Gemini blocked the TTS prompt."
            : "Google Gemini returned no audio data.",
          response?.promptFeedback?.blockReason
            ? "GEMINI_TTS_PROMPT_BLOCKED"
            : "GEMINI_TTS_EMPTY_AUDIO",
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
        usage: response.usageMetadata ?? null,
      });
    } catch (error) {
      if (error?.code && error?.statusCode) throw error;
      const statusCode = Number(error?.status) || 502;
      const code = String(error?.code ?? error?.status ?? "GEMINI_TTS_REQUEST_FAILED");
      const safeMessage = statusCode === 401 || statusCode === 403
        ? "Google Cloud authentication or permissions were rejected for Gemini TTS."
        : statusCode === 429
          ? "Google Gemini TTS quota or rate limit was exceeded."
          : statusCode >= 500
            ? "Google Gemini TTS service returned a server error."
            : "Google Gemini TTS request failed. Check the Google Cloud project, API enablement, model access, and request configuration.";
      throw createTtsError(safeMessage, code, statusCode, error);
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }

  return Object.freeze({
    getStatus() {
      return Object.freeze({
        provider: "Google Gemini",
        providerId: "google-gemini",
        model: MODEL_ID,
        configured: Boolean(projectId),
        credentialSource: projectId ? "google-application-default-credentials" : null,
        projectConfigured: Boolean(projectId),
        location,
        defaultVoice: voice,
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
