import { ANTHROPIC_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createProviderModelRegistry, resolveFirstConfiguredEnv, normalizeProviderError } from "../shared/providerUtilities.js";
import { createHttpProviderClient } from "../shared/httpProviderClient.js";

const ENV_NAMES = Object.freeze(["ANTHROPIC_API_KEY"]);
export function resolveAnthropicCredentials({ env = process.env } = {}) {
  const result = resolveFirstConfiguredEnv(ENV_NAMES, env);
  return Object.freeze({ configured: Boolean(result.value), credentialSource: result.source });
}
export function createAnthropicModelRegistry({ env = process.env, client } = {}) {
  let instance = client ?? null;
  const getClient = () => {
    if (instance) return instance;
    const credentials = resolveFirstConfiguredEnv(ENV_NAMES, env);
    if (!credentials.value) { const error = new Error("Anthropic Claude API key is not configured."); error.code = "ANTHROPIC_API_KEY_MISSING"; throw error; }
    instance = createHttpProviderClient({ providerId: "anthropic", apiKey: credentials.value, baseUrl: env.ANTHROPIC_BASE_URL || "https://api.anthropic.com/v1/", headers: { "x-api-key": credentials.value, "anthropic-version": "2023-06-01" } });
    return instance;
  };
  return createProviderModelRegistry({ providerId: "anthropic", catalog: ANTHROPIC_MODEL_CATALOG, createSetup: (key) => {
    const model = ANTHROPIC_MODEL_CATALOG.find((item) => item.key === key);
    return Object.freeze({ providerId: "anthropic", ...model, async testConnection() { try { const response = await getClient().listModels(); return Object.freeze({ success: true, providerId: "anthropic", modelId: model.apiModelId, available: Array.isArray(response.data) ? response.data.some((item) => item.id === model.apiModelId) : null }); } catch (error) { return Object.freeze({ success: false, error: normalizeProviderError(error, { providerId: "anthropic" }) }); } }, async generate(input) { return getClient().generate({ ...input, model: model.apiModelId }); } });
  }});
}
