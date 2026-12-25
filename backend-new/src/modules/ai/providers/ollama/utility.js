import { OLLAMA_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createProviderModelRegistry, normalizeProviderError } from "../shared/providerUtilities.js";
import { createHttpProviderClient } from "../shared/httpProviderClient.js";

const DEFAULT_BASE_URL = "http://127.0.0.1:11434/v1/";

export function resolveOllamaCredentials({ env = process.env } = {}) {
  const baseUrl = String(env.OLLAMA_BASE_URL ?? "").trim();
  return Object.freeze({
    configured: Boolean(baseUrl),
    credentialSource: baseUrl ? "OLLAMA_BASE_URL" : null,
  });
}

export function createOllamaModelRegistry({ env = process.env, client = null } = {}) {
  let instance = client;
  const getClient = () => {
    if (instance) return instance;
    const baseUrl = String(env.OLLAMA_BASE_URL ?? DEFAULT_BASE_URL).trim();
    instance = createHttpProviderClient({
      providerId: "ollama",
      // Ollama's local OpenAI-compatible endpoint ignores this placeholder.
      apiKey: "ollama",
      baseUrl,
      timeoutMs: Number(env.OLLAMA_TIMEOUT_MS) || 300_000,
    });
    return instance;
  };

  return createProviderModelRegistry({
    providerId: "ollama",
    catalog: OLLAMA_MODEL_CATALOG,
    createSetup: (key) => {
      const model = OLLAMA_MODEL_CATALOG.find((item) => item.key === key);
      return Object.freeze({
        providerId: "ollama",
        ...model,
        async testConnection() {
          try {
            const response = await getClient().listModels();
            const installed = Array.isArray(response?.data)
              ? response.data.some((item) => item?.id === model.apiModelId)
              : false;
            if (!installed) {
              const error = new Error(`Local model '${model.apiModelId}' is not installed. Run: ollama pull ${model.apiModelId}`);
              error.code = "OLLAMA_MODEL_NOT_INSTALLED";
              throw error;
            }
            return Object.freeze({ success: true, providerId: "ollama", modelId: model.apiModelId, installed: true, executionMode: "local" });
          } catch (error) {
            if (error?.code === "OLLAMA_MODEL_NOT_INSTALLED") throw error;
            const normalized = normalizeProviderError(error, { providerId: "ollama" });
            const wrapped = new Error(normalized.message, { cause: error });
            wrapped.code = normalized.code;
            wrapped.status = normalized.statusCode;
            throw wrapped;
          }
        },
        async generate(input) {
          return getClient().generate({ ...input, model: model.apiModelId });
        },
      });
    },
  });
}
