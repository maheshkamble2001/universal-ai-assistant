const INTERACTIONS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODEL_ID = "gemini-4-hydrogen";
const THINKING_LEVELS = new Set(["LOW", "MEDIUM", "HIGH", "XHIGH"]);

function createSetupError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  if (statusCode) error.statusCode = statusCode;
  return error;
}

function readApiKey(env) {
  return [
    env.GEMINI_API_KEY,
    env.GOOGLE_API_KEY,
    env.GOOGLE_GENAI_API_KEY,
  ].map((value) => String(value ?? "").trim()).find(Boolean) ?? null;
}

function extractText(payload) {
  return (payload?.steps ?? [])
    .filter((step) => step?.type === "model_output")
    .flatMap((step) => step?.content ?? [])
    .filter((part) => part?.type === "text")
    .map((part) => part?.text ?? "")
    .join("")
    .trim();
}

export const GEMINI_4_HYDROGEN_MODEL_ID = MODEL_ID;
export const GEMINI_4_HYDROGEN_DEFAULT_THINKING_LEVEL = "HIGH";

export function createGemini4HydrogenSetup({
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = 60_000,
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  const apiKey = readApiKey(env);
  const configuredThinkingLevel = String(env.GEMINI_4_HYDROGEN_THINKING_LEVEL ?? "HIGH")
    .trim()
    .toUpperCase();
  const thinkingLevel = THINKING_LEVELS.has(configuredThinkingLevel)
    ? configuredThinkingLevel
    : GEMINI_4_HYDROGEN_DEFAULT_THINKING_LEVEL;

  async function generate({ input, thinkingLevel: requestedThinkingLevel = thinkingLevel } = {}) {
    if (!apiKey) {
      throw createSetupError(
        "Gemini 4 Hydrogen is not configured. Add GEMINI_API_KEY to backend-new environment.",
        "GEMINI_API_KEY_MISSING",
        503,
      );
    }
    if (typeof input !== "string" || !input.trim()) {
      throw createSetupError("input is required.", "GEMINI_INVALID_INPUT", 400);
    }

    const normalizedThinkingLevel = String(requestedThinkingLevel).trim().toUpperCase();
    if (!THINKING_LEVELS.has(normalizedThinkingLevel)) {
      throw createSetupError(
        "thinkingLevel must be LOW, MEDIUM, HIGH, or XHIGH.",
        "GEMINI_INVALID_THINKING_LEVEL",
        400,
      );
    }

    const controller = new AbortController();
    let timeoutHandle;
    try {
      const timeout = new Promise((_, reject) => {
        timeoutHandle = setTimeout(() => {
          controller.abort();
          reject(createSetupError("Gemini 4 Hydrogen request timed out.", "GEMINI_REQUEST_TIMEOUT", 504));
        }, timeoutMs);
      });

      const request = (async () => {
        const response = await fetchImpl(INTERACTIONS_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            model: MODEL_ID,
            input: input.trim(),
            generation_config: {
              thinking_level: normalizedThinkingLevel.toLowerCase(),
            },
          }),
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw createSetupError(
            payload?.error?.message || "Google Gemini request failed.",
            payload?.error?.status || "GEMINI_REQUEST_FAILED",
            response.status,
          );
        }

        const text = extractText(payload);
        if (payload?.status !== "completed" || !text) {
          throw createSetupError(
            "Gemini 4 Hydrogen did not return a completed text response.",
            "GEMINI_EMPTY_RESPONSE",
            502,
          );
        }

        return Object.freeze({
          model: MODEL_ID,
          status: payload.status,
          text,
          interactionId: payload.id ?? null,
          usage: payload.usage ?? null,
          thinkingLevel: normalizedThinkingLevel,
        });
      })();

      return await Promise.race([request, timeout]);
    } catch (error) {
      if (error?.code && error?.statusCode) throw error;
      if (error?.name === "AbortError") {
        throw createSetupError("Gemini 4 Hydrogen request timed out.", "GEMINI_REQUEST_TIMEOUT", 504, error);
      }
      throw createSetupError(
        "Gemini 4 Hydrogen request could not be completed.",
        "GEMINI_REQUEST_FAILED",
        502,
        error,
      );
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
        configured: Boolean(apiKey),
        credentialSource: apiKey ? "environment" : null,
        thinkingLevel,
        supportedThinkingLevels: Object.freeze([...THINKING_LEVELS]),
      });
    },

    generate,

    async testConnection() {
      const result = await generate({
        input: "Reply with exactly: Gemini 4 Hydrogen connection successful.",
      });
      return Object.freeze({
        connected: true,
        provider: "Google Gemini",
        model: MODEL_ID,
        status: result.status,
        response: result.text,
      });
    },
  });
}

export default createGemini4HydrogenSetup;
