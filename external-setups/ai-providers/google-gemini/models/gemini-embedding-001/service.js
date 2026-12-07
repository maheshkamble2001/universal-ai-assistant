import { resolveGoogleGeminiApiKey } from "../../../../../external-setups/ai-providers/google-gemini/client/createGoogleGeminiClient.js";
import { generateGoogleGeminiEmbedding } from "../../../../../external-setups/ai-providers/google-gemini/client/generateGoogleGeminiEmbedding.js";

const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
const DEFAULT_OUTPUT_DIMENSIONALITY = 3072;
const TASK_TYPES = new Set([
  "RETRIEVAL_QUERY",
  "RETRIEVAL_DOCUMENT",
  "SEMANTIC_SIMILARITY",
  "CLASSIFICATION",
  "CLUSTERING",
]);

function createEmbeddingError(message, code, statusCode, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export function resolveGeminiEmbeddingConfig({ env = process.env } = {}) {
  const apiKey = resolveGoogleGeminiApiKey({ env });
  const model = String(env.GEMINI_EMBEDDING_MODEL ?? "").trim() || DEFAULT_EMBEDDING_MODEL;
  const outputDimensionality = Number(env.GEMINI_EMBEDDING_DIMENSIONS || DEFAULT_OUTPUT_DIMENSIONALITY);
  return Object.freeze({
    provider: "Google Gemini",
    providerId: "google-gemini",
    model,
    apiKey,
    configured: Boolean(apiKey),
    outputDimensionality,
  });
}

export function createGeminiEmbeddingService({
  env = process.env,
  generateEmbedding = generateGoogleGeminiEmbedding,
  timeoutMs = 30_000,
} = {}) {
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive number.");
  }

  return Object.freeze({
    getStatus() {
      const config = resolveGeminiEmbeddingConfig({ env });
      return {
        provider: config.provider,
        providerId: config.providerId,
        model: config.model,
        configured: config.configured,
        outputDimensionality: config.outputDimensionality,
      };
    },

    async embedText({ text, taskType = "RETRIEVAL_DOCUMENT" } = {}) {
      if (typeof text !== "string" || !text.trim()) {
        throw createEmbeddingError("text is required.", "AI_EMBEDDING_TEXT_REQUIRED", 400);
      }
      if (text.length > 30_000) {
        throw createEmbeddingError("text must be 30,000 characters or fewer.", "AI_EMBEDDING_TEXT_TOO_LONG", 400);
      }
      if (!TASK_TYPES.has(taskType)) {
        throw createEmbeddingError("Unsupported embedding task type.", "AI_EMBEDDING_INVALID_TASK", 400);
      }

      const config = resolveGeminiEmbeddingConfig({ env });
      if (!config.apiKey) {
        throw createEmbeddingError("Gemini Embedding is not configured. Add GEMINI_API_KEY to backend-new environment.", "AI_EMBEDDING_NOT_CONFIGURED", 503);
      }
      if (!Number.isInteger(config.outputDimensionality) || config.outputDimensionality < 1 || config.outputDimensionality > 3072) {
        throw createEmbeddingError("GEMINI_EMBEDDING_DIMENSIONS must be between 1 and 3072.", "AI_EMBEDDING_INVALID_DIMENSIONS", 500);
      }

      const controller = new AbortController();
      let timeoutHandle;
      try {
        const timeout = new Promise((_, reject) => {
          timeoutHandle = setTimeout(() => {
            controller.abort();
            const error = new Error("Gemini embedding request timed out.");
            error.name = "TimeoutError";
            reject(error);
          }, timeoutMs);
        });
        const result = await Promise.race([
          generateEmbedding({
            apiKey: config.apiKey,
            model: config.model,
            text: text.trim(),
            taskType,
            outputDimensionality: config.outputDimensionality,
            signal: controller.signal,
          }),
          timeout,
        ]);
        return Object.freeze({
          provider: config.provider,
          providerId: config.providerId,
          model: config.model,
          taskType,
          dimensions: result.dimensions,
          embedding: result.values,
        });
      } catch (error) {
        if (error?.statusCode && error?.code) throw error;
        const status = Number(error?.status ?? error?.statusCode);
        if (error?.name === "TimeoutError" || error?.name === "AbortError") {
          throw createEmbeddingError("Gemini embedding request timed out.", "AI_EMBEDDING_TIMEOUT", 504, error);
        }
        if (status === 401 || status === 403) {
          throw createEmbeddingError("Gemini embedding access was denied. Check the API key and model access.", "AI_EMBEDDING_ACCESS_DENIED", 502, error);
        }
        if (status === 404) {
          throw createEmbeddingError("The configured Gemini embedding model is unavailable.", "AI_EMBEDDING_MODEL_UNAVAILABLE", 502, error);
        }
        if (status === 429) {
          throw createEmbeddingError("Gemini embedding quota or rate limit was reached.", "AI_EMBEDDING_RATE_LIMITED", 503, error);
        }
        if (status >= 500) {
          throw createEmbeddingError("Google Gemini embedding service is temporarily unavailable.", "AI_EMBEDDING_PROVIDER_UNAVAILABLE", 503, error);
        }
        throw createEmbeddingError("Gemini could not generate the embedding.", "AI_EMBEDDING_FAILED", 502, error);
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    },
  });
}
