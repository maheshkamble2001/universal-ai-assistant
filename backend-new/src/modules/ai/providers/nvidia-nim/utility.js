import { NVIDIANIM_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createProviderModelRegistry, resolveFirstConfiguredEnv, normalizeProviderError } from "../shared/providerUtilities.js";
import { createHttpProviderClient } from "../shared/httpProviderClient.js";

const ENV_NAMES = Object.freeze(["NVIDIA_API_KEY","NVIDIA_NIM_API_KEY"]);
export function resolveNvidiaNimCredentials({ env = process.env } = {}) {
  const result = resolveFirstConfiguredEnv(ENV_NAMES, env);
  return Object.freeze({ configured: Boolean(result.value), credentialSource: result.source });
}
export function createNvidiaNimModelRegistry({ env = process.env, client, credentialResolver = null } = {}) {
  let instance = client ?? null;
  const getClient = async () => {
    if (instance) return instance;
    const credentials = credentialResolver ? await credentialResolver.resolve("nvidia-nim", ["NVIDIA_API_KEY", "NVIDIA_NIM_API_KEY"]) : resolveFirstConfiguredEnv(ENV_NAMES, env);
    if (!credentials.value) { const error = new Error("NVIDIA NIM API key is not configured."); error.code = "NVIDIA_NIM_API_KEY_MISSING"; throw error; }
    instance = createHttpProviderClient({ providerId: "nvidia-nim", apiKey: credentials.value, baseUrl: env.NVIDIA_NIM_BASE_URL || "https://integrate.api.nvidia.com/v1/" });
    return instance;
  };
  return createProviderModelRegistry({ providerId: "nvidia-nim", catalog: NVIDIANIM_MODEL_CATALOG, createSetup: (key) => {
    const model = NVIDIANIM_MODEL_CATALOG.find((item) => item.key === key);
    return Object.freeze({ providerId: "nvidia-nim", ...model, async testConnection() { try { const response = await (await getClient()).listModels(); return Object.freeze({ success: true, providerId: "nvidia-nim", modelId: model.apiModelId, available: Array.isArray(response.data) ? response.data.some((item) => item.id === model.apiModelId) : null }); } catch (error) { return Object.freeze({ success: false, error: normalizeProviderError(error, { providerId: "nvidia-nim" }) }); } }, async generate(input) { return (async () => (await getClient()).generate({ ...input, model: model.apiModelId }))(); } });
  }});
}
