/**
 * Prompt-AI API setup catalogue.
 *
 * Prompt AI currently uses the same Google Gemini API provider as Main AI,
 * while remaining a separate service/role so its model and behavior can be
 * changed independently later.
 */
export const PROMPT_PROVIDER_SETUP_REGISTRY = Object.freeze([
  Object.freeze({
    id: "gemini-prompt-ai",
    providerId: "google-gemini",
    name: "Google Gemini API (Prompt AI)",
    category: "prompt-generation-and-optimization",
    setupKind: "REMOTE_API",
    purpose: [
      "prompt-generation",
      "prompt-rewriting",
      "prompt-optimization",
      "instruction-structuring",
      "context-preparation",
    ],
    runtime: "node",
    sdkPackage: "@google/genai",
    apiKeyEnv: ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY"],
    modelEnv: ["GEMINI_PROMPT_MODEL", "GEMINI_MODEL"],
    defaultModel: null,
    tokenCost: "GEMINI_API_USAGE_APPLIES",
    notes: "Uses Google Gemini API as a dedicated Prompt AI role. Main AI and Prompt AI remain logically separate and can use different model settings.",
    officialUrl: "https://ai.google.dev/gemini-api/docs",
  }),
]);

export function getPromptProviderSetupById(id) {
  return PROMPT_PROVIDER_SETUP_REGISTRY.find((item) => item.id === id) ?? null;
}
