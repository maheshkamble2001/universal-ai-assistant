import { GoogleGenAI } from "@google/genai";
import { getGoogleAIModelByKey } from "./google-ai-model-catalog.js";

const API_KEY_NAMES = ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY"];

export function resolveGoogleAIModelConfig(modelKey, { env = process.env } = {}) {
  const model = getGoogleAIModelByKey(modelKey);
  if (!model) {
    const error = new Error(`Unknown Google AI model key: ${modelKey}`);
    error.code = "GOOGLE_AI_MODEL_UNKNOWN";
    throw error;
  }

  const apiKey = API_KEY_NAMES
    .map((name) => String(env[name] ?? "").trim())
    .find(Boolean) ?? null;

  return Object.freeze({
    providerId: "google-gemini",
    setupId: model.key,
    modelKey: model.key,
    modelName: model.name,
    apiModelId: model.apiModelId,
    capability: model.capability,
    configured: Boolean(apiKey),
    apiKeyConfigured: Boolean(apiKey),
    credentialSource: apiKey ? "environment" : null,
    available: Boolean(model.apiModelId) && model.status === "ID_VERIFIED_ENDPOINT_TEST_REQUIRED",
    status: model.status,
  });
}

/**
 * Creates a model-scoped Google GenAI setup. The API key is never returned
 * from getStatus() and is only passed to the SDK client constructor.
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
        `The API identifier or endpoint for ${config.modelName} has not been verified; this setup is metadata-only.`,
      );
      error.code = "GOOGLE_AI_MODEL_NOT_CALLABLE";
      throw error;
    }
    if (!config.apiKeyConfigured) {
      const error = new Error("Google Gemini API key is not configured.");
      error.code = "GEMINI_API_KEY_MISSING";
      throw error;
    }
    client ??= clientFactory(
      API_KEY_NAMES.map((name) => String(env[name] ?? "").trim()).find(Boolean),
    );
    return client;
  }

  return Object.freeze({
    getStatus() {
      return Object.freeze({
        ...config,
        ready: config.available && config.configured,
      });
    },

    async generateContent({ contents, generationConfig, model: overrideModel } = {}) {
      if (config.capability !== "generation" && config.capability !== "robotics") {
        const error = new Error(`Model capability '${config.capability}' does not support generateContent through this setup.`);
        error.code = "GOOGLE_AI_CAPABILITY_MISMATCH";
        throw error;
      }
      if (contents === undefined || contents === null || contents === "") {
        throw new TypeError("contents must not be empty.");
      }
      const activeClient = getClient();
      return activeClient.models.generateContent({
        model: overrideModel || config.apiModelId,
        contents,
        ...(generationConfig ? { config: generationConfig } : {}),
      });
    },

    async testConnection() {
      const response = await this.generateContent({
        contents: "Reply with exactly GOOGLE_AI_SETUP_OK.",
        generationConfig: { maxOutputTokens: 24 },
      });
      return Object.freeze({
        connected: true,
        providerId: config.providerId,
        modelKey: config.modelKey,
        apiModelId: config.apiModelId,
        responseReceived: Boolean(response?.text),
      });
    },
  });
}

export function createGoogleAIModelSetupRegistry(options = {}) {
  return Object.freeze(
    (awaitlessCatalog()).map((model) => Object.freeze({
      key: model.key,
      create: () => createGoogleAIModelSetup(model.key, options),
    })),
  );
}

function awaitlessCatalog() {
  // Keep registry construction synchronous and side-effect free.
  return GOOGLE_AI_MODEL_CATALOG;
}

import { GOOGLE_AI_MODEL_CATALOG } from "./google-ai-model-catalog.js";
