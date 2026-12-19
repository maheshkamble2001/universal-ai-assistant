import { ANTHROPIC_MODEL_CATALOG } from "./catalog/model-catalog.js";
import { createProviderModelRegistry, resolveFirstConfiguredEnv, normalizeProviderError, withProviderTimeout } from "../shared/providerUtilities.js";

export function createAnthropicClient({ apiKey, baseUrl = "https://api.anthropic.com/v1/", timeoutMs = 120_000 } = {}) {
  async function request(path, payload, { signal } = {}) {
    return withProviderTimeout(async ({ signal }) => {
      const response = await fetch(new URL(path, baseUrl.endsWith("/") ? baseUrl : baseUrl + "/"), {
        method: payload ? "POST" : "GET", signal,
        headers: { "x-api-key": apiKey, "anthropic-version": "2026-10-21", "content-type": "application/json", accept: "application/json" },
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) { const error = new Error(body?.error?.message ?? "Anthropic request failed."); error.status = response.status; throw error; }
      return body;
    }, { timeoutMs, signal });
  }
  return Object.freeze({
    listModels: () => request("models"),
    countTokens: ({ model, messages, thinking, effort, signal }) => {
      const system = messages.filter((item) => item.role === "system").map((item) => item.content).join("\n");
      const conversation = messages.filter((item) => item.role !== "system");
      return request("messages/count_tokens", {
        model,
        ...(system ? { system } : {}),
        messages: conversation,
        ...(thinking ? { thinking } : {}),
        ...(effort ? { output_config: { effort } } : {}),
      }, { signal });
    },
    generate: ({ model, messages, maxTokens = 1024, thinking, effort, outputConfig, tools, toolChoice, metadata, stopSequences, signal }) => {
      const system = messages.filter((item) => item.role === "system").map((item) => item.content).join("\n");
      const conversation = messages.filter((item) => item.role !== "system");
      return request("messages", { model, max_tokens: maxTokens, ...(system ? { system } : {}), messages: conversation, ...(thinking ? { thinking } : {}), ...((effort || outputConfig) ? { output_config: { ...(effort ? { effort } : {}), ...(outputConfig ?? {}) } } : {}), ...(Array.isArray(tools) && tools.length ? { tools } : {}), ...(toolChoice ? { tool_choice: toolChoice } : {}), ...(metadata ? { metadata } : {}), ...(Array.isArray(stopSequences) && stopSequences.length ? { stop_sequences: stopSequences } : {}) }, { signal });
    },
  });
}

const ENV_NAMES = Object.freeze(["ANTHROPIC_API_KEY"]);
export function resolveAnthropicCredentials({ env = process.env } = {}) {
  const result = resolveFirstConfiguredEnv(ENV_NAMES, env);
  return Object.freeze({ configured: Boolean(result.value), credentialSource: result.source });
}
export function createAnthropicModelRegistry({ env = process.env, client, credentialResolver = null } = {}) {
  let instance = client ?? null;
  let activeCredential = null;
  const getClient = async () => {
    if (client) return client;
    const credentials = credentialResolver ? await credentialResolver.resolve("anthropic", ENV_NAMES) : resolveFirstConfiguredEnv(ENV_NAMES, env);
    if (!credentials.value) { const error = new Error("Anthropic Claude API key is not configured."); error.code = "ANTHROPIC_API_KEY_MISSING"; throw error; }
    // Refresh the in-memory client immediately when a managed or environment
    // credential is rotated; callers do not need to restart the backend.
    if (!instance || activeCredential !== credentials.value) {
      instance = createAnthropicClient({ apiKey: credentials.value, baseUrl: env.ANTHROPIC_BASE_URL || "https://api.anthropic.com/v1/" });
      activeCredential = credentials.value;
    }
    return instance;
  };
  return createProviderModelRegistry({ providerId: "anthropic", catalog: ANTHROPIC_MODEL_CATALOG, createSetup: (key) => {
    const model = ANTHROPIC_MODEL_CATALOG.find((item) => item.key === key);
    return Object.freeze({ providerId: "anthropic", ...model, modelId: model.apiModelId, async testConnection() { try { const response = await (await getClient()).listModels(); return Object.freeze({ success: true, providerId: "anthropic", modelId: model.apiModelId, available: Array.isArray(response.data) ? response.data.some((item) => item.id === model.apiModelId) : null }); } catch (error) { return Object.freeze({ success: false, error: normalizeProviderError(error, { providerId: "anthropic" }) }); } }, async countTokens(input) { return (await getClient()).countTokens({ ...input, model: model.apiModelId }); }, async generate(input) { return (async () => (await getClient()).generate({ ...input, model: model.apiModelId }))(); } });
  }});
}
