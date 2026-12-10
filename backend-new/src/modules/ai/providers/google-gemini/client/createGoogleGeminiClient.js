export const GOOGLE_GEMINI_API_KEY_ENV_NAMES = Object.freeze([
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GOOGLE_GENAI_API_KEY",
]);

export function resolveGoogleGeminiApiKey({ env = process.env } = {}) {
  return GOOGLE_GEMINI_API_KEY_ENV_NAMES
    .map((name) => String(env[name] ?? "").trim())
    .find(Boolean) ?? null;
}

/**
 * SDK-neutral factory: the backend injects its installed GoogleGenAI client.
 * This keeps provider setup logic decoupled from SDK construction and allows
 * the AI application layer to control client lifecycle and configuration.
 */
export function createGoogleGeminiClient({ apiKey, GeminiClient } = {}) {
  const resolvedKey = String(apiKey ?? "").trim();
  if (!resolvedKey) {
    const error = new Error("Google Gemini API key is not configured.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }
  if (typeof GeminiClient !== "function") {
    const error = new Error("A Google GenAI SDK client constructor must be injected by the consuming application.");
    error.code = "GEMINI_CLIENT_CONSTRUCTOR_REQUIRED";
    throw error;
  }
  return new GeminiClient({ apiKey: resolvedKey });
}
