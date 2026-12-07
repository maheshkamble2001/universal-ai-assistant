import { GoogleGenAI } from "@google/genai";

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

export function createGoogleGeminiClient({ apiKey, GeminiClient = GoogleGenAI } = {}) {
  const resolvedKey = String(apiKey ?? "").trim();
  if (!resolvedKey) {
    const error = new Error("Google Gemini API key is not configured.");
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }
  return new GeminiClient({ apiKey: resolvedKey });
}
