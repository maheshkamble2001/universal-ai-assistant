import { DEEPSEEK_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createProviderModelRegistry, resolveFirstConfiguredEnv, normalizeProviderError } from "../shared/providerUtilities.js";
import { createHttpProviderClient } from "../shared/httpProviderClient.js";

const ENV_NAMES = Object.freeze(["DEEPSEEK_API_KEY"]);
export function resolveDeepSeekCredentials({ env = process.env } = {}) {
  const result = resolveFirstConfiguredEnv(ENV_NAMES, env);
  return Object.freeze({ configured: Boolean(result.value), credentialSource: result.source });
}
export function createDeepSeekModelRegistry({ env = process.env, client, credentialResolver = null } = {}) {
  let instance = client ?? null;
  const getClient = async () => {
    if (instance) return instance;
    const credentials = credentialResolver ? await credentialResolver.resolve("deepseek", ["DEEPSEEK_API_KEY"]) : resolveFirstConfiguredEnv(ENV_NAMES, env);
    if (!credentials.value) { const error = new Error("DeepSeek API key is not configured."); error.code = "DEEPSEEK_API_KEY_MISSING"; throw error; }
    instance = createHttpProviderClient({ providerId: "deepseek", apiKey: credentials.value, baseUrl: env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1/" });
    return instance;
  };
  return createProviderModelRegistry({ providerId: "deepseek", catalog: DEEPSEEK_MODEL_CATALOG, createSetup: (key) => {
    const model = DEEPSEEK_MODEL_CATALOG.find((item) => item.key === key);
    return Object.freeze({ providerId: "deepseek", ...model, async testConnection() { try { const response = await (await getClient()).listModels(); return Object.freeze({ success: true, providerId: "deepseek", modelId: model.apiModelId, available: Array.isArray(response.data) ? response.data.some((item) => item.id === model.apiModelId) : null }); } catch (error) { return Object.freeze({ success: false, error: normalizeProviderError(error, { providerId: "deepseek" }) }); } }, async generate(input) { return (async () => (await getClient()).generate({ ...input, model: model.apiModelId }))(); } });
  }});
}
