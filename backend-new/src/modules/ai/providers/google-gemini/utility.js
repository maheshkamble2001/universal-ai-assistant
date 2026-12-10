import { GoogleGenAI } from "@google/genai";
import { GOOGLE_AI_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createGoogleAIModelSetup } from "./core/googleAIModelSetupFactory.js";
import {
  createProviderModelRegistry,
  extractProviderText,
  normalizeProviderError,
  resolveFirstConfiguredEnv,
} from "../shared/providerUtilities.js";

export function resolveGoogleGeminiCredentials({ env = process.env } = {}) {
  const resolved = resolveFirstConfiguredEnv(
    ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY"],
    env,
  );
  return Object.freeze({
    configured: Boolean(resolved.value),
    credentialSource: resolved.source,
  });
}

export function normalizeGoogleGeminiError(error) {
  return normalizeProviderError(error, { providerId: "google-gemini", fallbackCode: "REQUEST_FAILED" });
}

export function extractGoogleGeminiText(response) {
  return extractProviderText(response);
}

export function createGoogleGeminiModelRegistry(options = {}) {
  return createProviderModelRegistry({
    providerId: "google-gemini",
    catalog: GOOGLE_AI_MODEL_CATALOG,
    createSetup: (modelKey) => createGoogleAIModelSetup(modelKey, {
      ...options,
      GeminiClient: options.GeminiClient ?? GoogleGenAI,
      credentialResolver: options.credentialResolver ?? null,
    }),
  });
}
