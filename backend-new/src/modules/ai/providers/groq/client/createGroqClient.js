import Groq from "groq-sdk";

export const GROQ_API_KEY_ENV_NAMES = Object.freeze(["GROQ_API_KEY"]);

export function resolveGroqApiKey(env = process.env) {
  return String(env.GROQ_API_KEY ?? "").trim();
}

export function createGroqClient({ apiKey = resolveGroqApiKey(), clientOptions = {}, GroqClient = Groq } = {}) {
  if (!apiKey) throw new Error("GROQ_API_KEY is not configured.");
  return new GroqClient({ apiKey, ...clientOptions });
}
