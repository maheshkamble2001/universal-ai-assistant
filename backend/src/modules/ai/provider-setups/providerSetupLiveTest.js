const PROVIDER_TEST_CONFIG = Object.freeze({
  groq: {
    name: "Groq",
    envKey: "GROQ_API_KEY",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions",
  },
  "nvidia-nim": {
    name: "NVIDIA NIM",
    envKey: "NVIDIA_API_KEY",
    baseUrl: "https://integrate.api.nvidia.com/v1/chat/completions",
  },
  cohere: {
    name: "Cohere",
    envKey: "COHERE_API_KEY",
    baseUrl: "https://api.cohere.ai/compatibility/v1/chat/completions",
  },
});

const MAX_API_KEY_LENGTH = 4096;
const MAX_MODEL_LENGTH = 200;
const REQUEST_TIMEOUT_MS = 20000;

const MAX_RESPONSE_BYTES = 128 * 1024;

async function readProviderJsonLimited(response) {
  if (!response.body) throw new Error("Provider returned an empty response.");
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error("Provider test response exceeded the size limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

export async function testProviderSetupConnection({ providerId, apiKey: suppliedApiKey, model: suppliedModel } = {}) {
  const config = PROVIDER_TEST_CONFIG[providerId];
  if (!config) {
    return { success: false, status: 400, message: "Individual live testing is not enabled for this provider." };
  }

  const temporaryApiKey = typeof suppliedApiKey === "string" ? suppliedApiKey.trim() : "";
  const model = typeof suppliedModel === "string" ? suppliedModel.trim() : "";
  if (temporaryApiKey.length > MAX_API_KEY_LENGTH || model.length > MAX_MODEL_LENGTH || /[\r\n]/.test(model)) {
    return { success: false, status: 400, message: "API key or model value exceeds the allowed format or length." };
  }

  const apiKey = temporaryApiKey || String(process.env[config.envKey] || "").trim();
  if (!apiKey) {
    return {
      success: false,
      status: 409,
      message: `${config.name} API key is not configured. Enter a temporary key or configure ${config.envKey} in the backend environment.`,
      data: { runningStatus: "NOT_CONFIGURED", model: model || null },
    };
  }
  if (!model) {
    return {
      success: false,
      status: 400,
      message: "Enter a model ID from the provider's current model catalogue before testing.",
      data: { runningStatus: "MODEL_REQUIRED" },
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(config.baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with the single word: OK" }],
        max_tokens: 16,
        temperature: 0,
      }),
      signal: controller.signal,
      redirect: "error",
    });

    let payload = null;
    try {
      payload = await readProviderJsonLimited(response);
    } catch {
      return { success: false, status: 502, message: "Provider returned an invalid or oversized test response.", data: { runningStatus: "INVALID_RESPONSE", model } };
    }
    if (!response.ok) {
      const message = response.status === 401 || response.status === 403
        ? "Provider rejected the API key or account access."
        : response.status === 404
          ? "Model or endpoint was not found. Check the model ID in the provider catalogue."
          : response.status === 429
            ? "Provider rate limit or free-tier quota was reached."
            : `Provider request failed (HTTP ${response.status}).`;
      return { success: false, status: response.status >= 400 && response.status <= 599 ? response.status : 502, message, data: { runningStatus: "NOT_REACHABLE", model } };
    }

    const reply = payload?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return { success: false, status: 502, message: "Provider responded, but the chat response format was not recognized.", data: { runningStatus: "INVALID_RESPONSE", model } };
    }

    return {
      success: true,
      status: 200,
      message: `${config.name} chat test completed successfully.`,
      data: {
        runningStatus: "RUNNING",
        provider: config.name,
        model: payload?.model || model,
        responseReceived: true,
        testedAt: new Date().toISOString(),
        keySource: temporaryApiKey ? "temporary_request" : "backend_environment",
      },
    };
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    return {
      success: false,
      status: timedOut ? 504 : 502,
      message: timedOut
        ? "Provider chat test timed out."
        : "Unable to reach the provider. Check network access, model availability and provider status.",
      data: { runningStatus: "NOT_REACHABLE", model },
    };
  } finally {
    clearTimeout(timeout);
  }
}

export const PROVIDER_SETUP_LIVE_TEST_IDS = Object.freeze(Object.keys(PROVIDER_TEST_CONFIG));
