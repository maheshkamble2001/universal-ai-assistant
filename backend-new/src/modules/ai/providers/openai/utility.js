import { OPENAI_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createProviderModelRegistry, resolveFirstConfiguredEnv, normalizeProviderError } from "../shared/providerUtilities.js";
import { createHttpProviderClient } from "../shared/httpProviderClient.js";

const ENV_NAMES = Object.freeze(["OPENAI_API_KEY"]);
export function resolveOpenAICredentials({ env = process.env } = {}) {
  const result = resolveFirstConfiguredEnv(ENV_NAMES, env);
  return Object.freeze({ configured: Boolean(result.value), credentialSource: result.source });
}
export function createOpenAIModelRegistry({ env = process.env, client, credentialResolver = null } = {}) {
  let instance = client ?? null;
  const getClient = async () => {
    if (instance) return instance;
    const credentials = credentialResolver ? await credentialResolver.resolve("openai", ["OPENAI_API_KEY"]) : resolveFirstConfiguredEnv(ENV_NAMES, env);
    if (!credentials.value) { const error = new Error("OpenAI API key is not configured."); error.code = "OPENAI_API_KEY_MISSING"; throw error; }
    instance = createHttpProviderClient({ providerId: "openai", apiKey: credentials.value, baseUrl: env.OPENAI_BASE_URL || "https://api.openai.com/v1/" });
    return instance;
  };
  return createProviderModelRegistry({ providerId: "openai", catalog: OPENAI_MODEL_CATALOG, createSetup: (key) => {
    const model = OPENAI_MODEL_CATALOG.find((item) => item.key === key);
    return Object.freeze({ providerId: "openai", ...model, async testConnection() { try { const response = await (await getClient()).listModels(); return Object.freeze({ success: true, providerId: "openai", modelId: model.apiModelId, available: Array.isArray(response.data) ? response.data.some((item) => item.id === model.apiModelId) : null }); } catch (error) { return Object.freeze({ success: false, error: normalizeProviderError(error, { providerId: "openai" }) }); } }, async generate(input) { return (async () => (await getClient()).generate({ ...input, model: model.apiModelId }))(); } });
  }});
}
