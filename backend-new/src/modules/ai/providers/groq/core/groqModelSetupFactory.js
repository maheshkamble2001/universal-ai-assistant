import { getGroqModelByKey } from "../catalog/model-catalog.js";

async function resolveClient(client, getClient) {
  const activeClient = client || (typeof getClient === "function" ? await getClient() : null);
  if (!activeClient) throw new Error("A configured Groq SDK client is required.");
  return activeClient;
}

async function captureRateLimitHeaders(request, onRateLimitHeaders, modelKey) {
  if (!request || typeof request.withResponse !== "function") return request;
  try {
    const result = await request.withResponse();
    if (typeof onRateLimitHeaders === "function") {
      try { await onRateLimitHeaders(result?.response?.headers, { modelKey }); } catch { /* telemetry must never break inference */ }
    }
    return result?.data;
  } catch (error) {
    if (typeof onRateLimitHeaders === "function" && error?.response?.headers) {
      try { await onRateLimitHeaders(error.response.headers, { modelKey }); } catch { /* telemetry must never break inference */ }
    }
    throw error;
  }
}

export function createGroqModelSetup(modelKey, { client, getClient, onRateLimitHeaders = null } = {}) {
  const model = getGroqModelByKey(modelKey);
  if (!model) throw new Error(`Unknown Groq model key: ${modelKey}`);

  const ensureCapability = (...allowed) => {
    if (!allowed.includes(model.capability)) {
      throw new Error(`Model ${model.key} does not support this operation.`);
    }
  };

  return Object.freeze({
    key: model.key,
    getStatus() {
      return {
        provider: "groq",
        modelKey: model.key,
        modelId: model.apiModelId,
        capability: model.capability,
        configured: Boolean(client || getClient),
        ready: false,
        connectionVerified: false,
      };
    },
    async generateContent({ messages, ...options }) {
      ensureCapability("chat-completion");
      if (!Array.isArray(messages) || messages.length === 0) throw new Error("messages must be a non-empty array.");
      const activeClient = await resolveClient(client, getClient);
      return captureRateLimitHeaders(activeClient.chat.completions.create({ model: model.apiModelId, messages, ...options }), onRateLimitHeaders, model.key);
    },
    async moderateContent({ messages, ...options }) {
      ensureCapability("moderation");
      if (!Array.isArray(messages) || messages.length === 0) throw new Error("messages must be a non-empty array.");
      const activeClient = await resolveClient(client, getClient);
      return captureRateLimitHeaders(activeClient.chat.completions.create({ model: model.apiModelId, messages, ...options }), onRateLimitHeaders, model.key);
    },
    async transcribeAudio({ file, ...options }) {
      ensureCapability("transcription", "transcription-and-translation");
      if (!file) throw new Error("An audio file is required for transcription.");
      const activeClient = await resolveClient(client, getClient);
      return captureRateLimitHeaders(activeClient.audio.transcriptions.create({ file, model: model.apiModelId, ...options }), onRateLimitHeaders, model.key);
    },
    async translateAudio({ file, ...options }) {
      ensureCapability("transcription-and-translation");
      if (!file) throw new Error("An audio file is required for translation.");
      const activeClient = await resolveClient(client, getClient);
      return captureRateLimitHeaders(activeClient.audio.translations.create({ file, model: model.apiModelId, ...options }), onRateLimitHeaders, model.key);
    },
    async generateSpeech({ input, voice, ...options }) {
      ensureCapability("text-to-speech");
      if (!input || !voice) throw new Error("input and voice are required for speech generation.");
      const activeClient = await resolveClient(client, getClient);
      return activeClient.audio.speech.create({ model: model.apiModelId, input, voice, response_format: "wav", ...options });
    },
    async testConnection() {
      const activeClient = await resolveClient(client, getClient);
      if (model.capability === "transcription" || model.capability === "transcription-and-translation") {
        const inventory = await activeClient.models.retrieve(model.apiModelId);
        return { success: true, model: inventory.id, verification: "model-access" };
      }
      if (model.capability === "text-to-speech") {
        const response = await activeClient.audio.speech.create({
          model: model.apiModelId,
          input: "Test.",
          voice: model.key === "orpheus-arabic-saudi" ? "fahad" : "hannah",
          response_format: "wav",
        });
        const audio = Buffer.from(await response.arrayBuffer());
        if (audio.length < 16) throw new Error("Groq TTS returned an empty audio payload.");
        return { success: true, model: model.apiModelId, audioBytes: audio.length };
      }
      const response = await activeClient.chat.completions.create({
        model: model.apiModelId,
        messages: [{ role: "user", content: "Reply with OK." }],
        max_completion_tokens: 16,
      });
      if (!response?.choices?.[0]?.message?.content) throw new Error("Groq returned an empty completion.");
      return { success: true, model: model.apiModelId, verification: "completion" };
    },
  });
}
