import { GoogleGenAI } from "@google/genai";
import {
  GOOGLE_AI_MODEL_CATALOG,
  getGoogleAIModelByKey,
} from "./google-ai-model-catalog.js";

const API_KEY_NAMES = ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY"];
const LIVE_CAPABILITIES = new Set(["live", "live-reasoning", "live-translation", "transcription", "native-audio-dialog"]);\nconst MUSIC_CAPABILITIES = new Set(["music-generation"]);

function resolveApiKey(env) {
  return API_KEY_NAMES.map((name) => String(env[name] ?? "").trim()).find(Boolean) ?? null;
}

function capabilityError(capability, method) {
  const error = new Error(`Model capability '${capability}' does not support ${method}.`);
  error.code = "GOOGLE_AI_CAPABILITY_MISMATCH";
  return error;
}

export function resolveGoogleAIModelConfig(modelKey, { env = process.env } = {}) {
  const model = getGoogleAIModelByKey(modelKey);
  if (!model) {
    const error = new Error(`Unknown Google AI model key: ${modelKey}`);
    error.code = "GOOGLE_AI_MODEL_UNKNOWN";
    throw error;
  }

  const apiKey = resolveApiKey(env);
  const apiIdVerified = Boolean(model.apiModelId)
    && model.status === "ID_VERIFIED_ENDPOINT_TEST_REQUIRED";

  return Object.freeze({
    providerId: "google-gemini",
    setupId: model.key,
    modelKey: model.key,
    modelName: model.name,
    apiModelId: model.apiModelId,
    capability: model.capability,
    apiSurface: model.apiSurface ?? null,
    configured: Boolean(apiKey),
    apiKeyConfigured: Boolean(apiKey),
    credentialSource: apiKey ? "environment" : null,
    available: apiIdVerified,
    status: model.status,
  });
}

/**
 * Capability-aware Google AI Studio setup.
 * Secrets are passed to the SDK only and are never returned by getStatus().
 */
export function createGoogleAIModelSetup(modelKey, {
  env = process.env,
  clientFactory = (apiKey) => new GoogleGenAI({ apiKey }),
} = {}) {
  const config = resolveGoogleAIModelConfig(modelKey, { env });
  let client;

  function getClient() {
    if (!config.available) {
      const error = new Error(
        `The API model ID/endpoint for ${config.modelName} is not verified for Google AI Studio; setup is metadata-only.`,
      );
      error.code = "GOOGLE_AI_MODEL_NOT_CALLABLE";
      throw error;
    }
    if (!config.apiKeyConfigured) {
      const error = new Error("Google Gemini API key is not configured.");
      error.code = "GEMINI_API_KEY_MISSING";
      throw error;
    }
    client ??= clientFactory(resolveApiKey(env));
    return client;
  }

  function assertCapability(allowed, method) {
    if (!allowed.includes(config.capability)) {
      throw capabilityError(config.capability, method);
    }
  }

  async function generateContent({ contents, generationConfig, model: overrideModel } = {}) {
    assertCapability(["generation", "robotics"], "generateContent");
    if (contents === undefined || contents === null || contents === "") {
      throw new TypeError("contents must not be empty.");
    }
    return getClient().models.generateContent({
      model: overrideModel || config.apiModelId,
      contents,
      ...(generationConfig ? { config: generationConfig } : {}),
    });
  }

  async function generateSpeech({ text, voiceName = "Kore", model: overrideModel } = {}) {
    assertCapability(["text-to-speech"], "generateSpeech");
    if (typeof text !== "string" || !text.trim()) {
      throw new TypeError("text must be a non-empty string.");
    }
    return getClient().models.generateContent({
      model: overrideModel || config.apiModelId,
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    });
  }

  async function embedContent({ contents, taskType, outputDimensionality } = {}) {
    assertCapability(["embeddings"], "embedContent");
    if (contents === undefined || contents === null || contents === "") {
      throw new TypeError("contents must not be empty.");
    }
    return getClient().models.embedContent({
      model: config.apiModelId,
      contents,
      ...(taskType ? { config: { taskType } } : {}),
      ...(outputDimensionality ? { config: { taskType, outputDimensionality } } : {}),
    });
  }

  async function connectLive({ callbacks = {}, config: liveConfig = {} } = {}) {
    assertCapability([...LIVE_CAPABILITIES], "connectLive");
    return getClient().live.connect({
      model: config.apiModelId,
      config: liveConfig,
      callbacks: {
        onopen: callbacks.onopen ?? (() => {}),
        onmessage: callbacks.onmessage ?? (() => {}),
        onerror: callbacks.onerror ?? (() => {}),
        onclose: callbacks.onclose ?? (() => {}),
      },
    });
  }

  async function testConnection() {
    if (!config.available) {
      const error = new Error("This model is not enabled for calls until its Google AI Studio API ID and endpoint are verified.");
      error.code = "GOOGLE_AI_MODEL_NOT_CALLABLE";
      throw error;
    }
    if (!config.apiKeyConfigured) {
      const error = new Error("Google Gemini API key is not configured.");
      error.code = "GEMINI_API_KEY_MISSING";
      throw error;
    }

    if (["generation", "robotics"].includes(config.capability)) {
      const response = await generateContent({
        contents: "Reply with exactly GOOGLE_AI_SETUP_OK.",
        generationConfig: { maxOutputTokens: 24 },
      });
      return Object.freeze({ connected: true, providerId: config.providerId, modelKey: config.modelKey, apiModelId: config.apiModelId, responseReceived: Boolean(response?.text) });
    }
    if (config.capability === "embeddings") {
      const response = await embedContent({ contents: "GOOGLE_AI_SETUP_OK" });
      return Object.freeze({ connected: true, providerId: config.providerId, modelKey: config.modelKey, apiModelId: config.apiModelId, responseReceived: Boolean(response?.embeddings?.length) });
    }
    if (config.capability === "text-to-speech") {
      const response = await generateSpeech({ text: "Google AI setup test." });
      return Object.freeze({ connected: true, providerId: config.providerId, modelKey: config.modelKey, apiModelId: config.apiModelId, responseReceived: Boolean(response?.candidates?.length) });
    }
    if (LIVE_CAPABILITIES.has(config.capability)) {
      const session = await connectLive();
      await session.close();
      return Object.freeze({ connected: true, providerId: config.providerId, modelKey: config.modelKey, apiModelId: config.apiModelId, responseReceived: true, note: "Live session handshake succeeded; media streaming must be tested by the client." });
    }
    const error = new Error(`No connection test is implemented for capability '${config.capability}'.`);
    error.code = "GOOGLE_AI_CAPABILITY_UNSUPPORTED";
    throw error;
  }

  return Object.freeze({
    getStatus() {
      return Object.freeze({ ...config, ready: config.available && config.configured });
    },
    generateContent,
    generateSpeech,
    embedContent,
    connectLive,
    testConnection,
  });
}

export function createGoogleAIModelSetupRegistry(options = {}) {
  return Object.freeze(GOOGLE_AI_MODEL_CATALOG.map((model) => Object.freeze({
    key: model.key,
    create: () => createGoogleAIModelSetup(model.key, options),
  })));
}
