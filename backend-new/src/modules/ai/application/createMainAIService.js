import { resolveGoogleGeminiApiKey } from "../../../../../external-setups/ai-providers/google-gemini/client/createGoogleGeminiClient.js";
import { generateGoogleGeminiInteraction } from "../../../../../external-setups/ai-providers/google-gemini/client/generateGoogleGeminiInteraction.js";

const DEFAULT_MODEL = "gemini-3.8-flash";
const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_TOKENS = 2048;

const LANGUAGE_INSTRUCTIONS = Object.freeze({
  auto: "Reply in the same language as the user's latest message. If multiple languages are used, respond naturally in the dominant language.",
  en: "Always respond in English.",
  mr: "Always respond in Marathi (मराठी).",
  hi: "Always respond in Hindi (हिन्दी).",
});

function createMainAIError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export function resolveMainAIConfig({ env = process.env } = {}) {
  const apiKey = resolveGoogleGeminiApiKey({ env });
  const model = String(env.GEMINI_MODEL ?? "").trim() || DEFAULT_MODEL;

  return Object.freeze({
    providerId: "google-gemini",
    provider: "Google Gemini",
    model,
    apiKey,
    apiKeyConfigured: Boolean(apiKey),
    configured: Boolean(apiKey),
    credentialSource: apiKey ? "environment" : null,
  });
}

function normalizeConversation(history = []) {
  if (!Array.isArray(history)) {
    throw createMainAIError("conversationMessages must be an array.", "AI_INVALID_CONVERSATION", 400);
  }
  if (history.length > 20) {
    throw createMainAIError("A maximum of 20 previous messages is supported.", "AI_CONVERSATION_TOO_LONG", 400);
  }

  return history.map((item, index) => {
    const role = item?.role === "assistant" ? "model" : item?.role === "user" ? "user" : null;
    const content = typeof item?.content === "string" ? item.content.trim() : "";
    if (!role || !content || content.length > 8000) {
      throw createMainAIError(`conversationMessages[${index}] is invalid.`, "AI_INVALID_CONVERSATION", 400);
    }
    return { role, parts: [{ text: content }] };
  });
}

function normalizeProviderError(error) {
  const status = Number(error?.status ?? error?.statusCode);
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return createMainAIError("Google Gemini request timed out. Please try again.", "AI_PROVIDER_TIMEOUT", 504, error);
  }
  if (status === 400) return createMainAIError("Google Gemini rejected the request. Check the message and model configuration.", "AI_PROVIDER_BAD_REQUEST", 502, error);
  if (status === 401 || status === 403) return createMainAIError("Google Gemini access was denied. Check the configured API key and model access.", "AI_PROVIDER_ACCESS_DENIED", 502, error);
  if (status === 404) return createMainAIError("The configured Gemini model is unavailable for this API project.", "AI_MODEL_UNAVAILABLE", 502, error);
  if (status === 429) return createMainAIError("Google Gemini quota or rate limit was reached. Please retry later.", "AI_PROVIDER_RATE_LIMITED", 503, error);
  if (status === 500 || status === 502 || status === 503 || status === 504) return createMainAIError("Google Gemini is temporarily unavailable. Please retry later.", "AI_PROVIDER_UNAVAILABLE", 503, error);
  return createMainAIError("Main AI could not complete the request.", "AI_REQUEST_FAILED", 502, error);
}

/**
 * Main AI owns lightweight reasoning, decision-making and task routing.
 * Database mutations are executed only through its authorized backend tools;
 * the model itself never receives direct database credentials.
 */
export function createMainAIService({
  env = process.env,
  generateInteraction = generateGoogleGeminiInteraction,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  promptOptimizerService = null,
} = {}) {
  if (promptOptimizerService && typeof promptOptimizerService.optimize !== "function") {
    throw new TypeError("promptOptimizerService must expose optimize().");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  return Object.freeze({
    getStatus() {
      const config = resolveMainAIConfig({ env });
      return {
        providerId: config.providerId,
        provider: config.provider,
        model: config.model,
        configured: config.configured,
        credentialSource: config.credentialSource,
      };
    },

    async generate({ message, conversationMessages = [], responseLanguage = "auto", maxOutputTokens = MAX_OUTPUT_TOKENS, thinkingLevel = "low" } = {}) {
      if (typeof message !== "string" || !message.trim()) {
        throw createMainAIError("message is required.", "AI_MESSAGE_REQUIRED", 400);
      }
      const prompt = message.trim();
      if (prompt.length > 20_000) {
        throw createMainAIError("message must be 20,000 characters or fewer.", "AI_MESSAGE_TOO_LONG", 400);
      }
      if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 64 || maxOutputTokens > 4000) {
        throw createMainAIError("maxOutputTokens must be an integer between 64 and 4000.", "AI_INVALID_TOKEN_BUDGET", 400);
      }
      const safeThinkingLevel = ["minimal", "low", "medium", "high"].includes(thinkingLevel) ? thinkingLevel : "low";

      // Every Main AI task passes through prompt compaction before task-model resolution.
      // Small requests use the local deterministic pass only to avoid spending more
      // tokens on an optimization call than the task itself would consume.
      let taskPrompt = prompt;
      let promptOptimization = null;
      if (promptOptimizerService) {
        const optimized = await promptOptimizerService.optimize({
          task: prompt,
          language: responseLanguage,
          maxOutputTokens,
          useAI: prompt.length >= 1200,
          compactOnly: prompt.length < 1200,
        });
        taskPrompt = optimized.prompt;
        promptOptimization = {
          mode: optimized.optimization?.mode ?? "local-fallback",
          provider: optimized.optimization?.provider ?? null,
          model: optimized.optimization?.model ?? null,
          usage: optimized.optimization?.usage ?? null,
          fallbackReason: optimized.optimization?.fallbackReason ?? null,
          sourceEstimatedInputTokens: optimized.metrics?.sourceEstimatedInputTokens ?? null,
          optimizedEstimatedInputTokens: optimized.metrics?.estimatedInputTokens ?? null,
        };
      }

      // Task provider/model resolution deliberately happens after optimization.
      const config = resolveMainAIConfig({ env });
      if (!config.apiKey) {
        throw createMainAIError("Main AI is not configured. Add GEMINI_API_KEY to backend-new environment.", "AI_PROVIDER_NOT_CONFIGURED", 503);
      }

      const language = Object.hasOwn(LANGUAGE_INSTRUCTIONS, responseLanguage)
        ? responseLanguage
        : "auto";
      const history = normalizeConversation(conversationMessages)
        .map((item) => `${item.role === "model" ? "Assistant" : "User"}: ${item.parts[0].text}`)
        .join("\n");
      const input = [LANGUAGE_INSTRUCTIONS[language], history, `User: ${taskPrompt}`].filter(Boolean).join("\n\n");
      let timeoutHandle;
      const controller = new AbortController();

      try {
        const timeout = new Promise((_, reject) => {
          timeoutHandle = setTimeout(() => {
            controller.abort();
            const error = new Error("Gemini request timed out.");
            error.name = "TimeoutError";
            reject(error);
          }, timeoutMs);
        });
        const response = await Promise.race([generateInteraction({
          apiKey: config.apiKey,
          model: config.model,
          input,
          maxOutputTokens,
          thinkingLevel: safeThinkingLevel,
          signal: controller.signal,
        }), timeout]);
        const reply = typeof response?.text === "string" ? response.text.trim() : "";
        if (!reply) {
          throw createMainAIError("Google Gemini returned an empty response.", "AI_EMPTY_RESPONSE", 502);
        }

        return Object.freeze({
          provider: config.provider,
          providerId: config.providerId,
          model: config.model,
          reply,
          interactionId: response.interactionId ?? null,
          usage: response.usage ?? null,
          promptOptimization,
        });
      } catch (error) {
        if (error?.statusCode && error?.code) throw error;
        throw normalizeProviderError(error);
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    },
  });
}
