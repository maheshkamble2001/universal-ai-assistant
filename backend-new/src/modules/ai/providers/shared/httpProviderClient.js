import { withProviderTimeout } from "./providerUtilities.js";

export function createHttpProviderClient({ providerId, apiKey, baseUrl, headers = {}, timeoutMs = 30000 }) {
  if (!providerId || !apiKey || !baseUrl) throw new TypeError("providerId, apiKey and baseUrl are required.");
  async function request(path, options = {}) {
    return withProviderTimeout(async ({ signal }) => {
      const response = await fetch(new URL(path.replace(/^\//, ""), baseUrl.endsWith("/") ? baseUrl : baseUrl + "/"), {
        ...options, signal,
        headers: { authorization: `Bearer ${apiKey}`, accept: "application/json", ...headers, ...(options.headers ?? {}) },
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(body?.error?.message ?? body?.message ?? `${providerId} request failed (${response.status}).`);
        error.status = response.status;
        throw error;
      }
      return body;
    }, { timeoutMs: options.timeoutMs ?? timeoutMs, signal: options.signal });
  }
  return Object.freeze({
    listModels: () => request("models"),
    generate: ({ model, messages, maxTokens = 1024, signal }) => request("chat/completions", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens }),
      signal,
    }),
  });
}
