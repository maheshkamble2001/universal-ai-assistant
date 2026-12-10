import { GoogleGenAI } from "@google/genai";

export const GEMINI_38_FLASH_MODEL_ID = "gemini-3.8-flash";

export function resolveGemini38FlashConfig({ env = process.env } = {}) {
  const apiKey = [
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "GOOGLE_GENAI_API_KEY",
  ].map((name) => String(env[name] ?? "").trim()).find(Boolean) ?? null;

  const configuredModel = String(env.GEMINI_38_FLASH_MODEL ?? "").trim();

  return Object.freeze({
    providerId: "google-gemini",
    setupId: "gemini-3-8-flash",
    modelId: configuredModel || GEMINI_38_FLASH_MODEL_ID,
    apiKey,
    apiKeyConfigured: Boolean(apiKey),
    configured: Boolean(apiKey),
    credentialSource: apiKey ? "environment" : null,
  });
}

export function createGemini38FlashClient({ env = process.env } = {}) {
  const config = resolveGemini38FlashConfig({ env });
  if (!config.apiKey) {
    const error = new Error("Gemini API key is not configured.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }

  return {
    config: {
      providerId: config.providerId,
      setupId: config.setupId,
      modelId: config.modelId,
    },
    client: new GoogleGenAI({ apiKey: config.apiKey }),
  };
}
