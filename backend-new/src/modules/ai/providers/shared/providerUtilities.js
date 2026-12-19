const RETRYABLE_HTTP_STATUSES = new Set([408, 409, 425, 429, 500, 502, 503, 504]);
const RETRYABLE_NETWORK_CODES = new Set(["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

export function resolveFirstConfiguredEnv(names, env = process.env) {
  if (!Array.isArray(names)) throw new TypeError("Environment variable names must be an array.");
  for (const name of names) {
    const value = String(env?.[name] ?? "").trim();
    if (value) return Object.freeze({ value, source: name });
  }
  return Object.freeze({ value: null, source: null });
}

export function normalizeProviderError(error, { providerId = "ai-provider", fallbackCode = "REQUEST_FAILED" } = {}) {
  const statusCode = Number(error?.status ?? error?.statusCode ?? error?.response?.status) || null;
  const originalCode = String(error?.code ?? "").trim();
  const retryable = RETRYABLE_HTTP_STATUSES.has(statusCode) || RETRYABLE_NETWORK_CODES.has(originalCode)
    || error?.name === "TimeoutError" || error?.name === "AbortError";
  const code = statusCode === 429 ? "RATE_LIMITED"
    : statusCode === 401 || statusCode === 403 ? "ACCESS_DENIED"
      : statusCode === 404 ? "MODEL_UNAVAILABLE"
        : statusCode && statusCode >= 500 ? "PROVIDER_UNAVAILABLE"
          : error?.name === "TimeoutError" || error?.name === "AbortError" ? "TIMEOUT"
            : fallbackCode;
  return Object.freeze({
    providerId,
    code: `${String(providerId).toUpperCase().replace(/[^A-Z0-9]+/g, "_")}_${code}`,
    statusCode,
    retryable,
    message: String(error?.message ?? "Provider request failed."),
  });
}

export async function withProviderTimeout(operation, { timeoutMs = 60_000, signal } = {}) {
  if (typeof operation !== "function") throw new TypeError("operation must be a function.");
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw new TypeError("timeoutMs must be a positive number.");
  if (signal?.aborted) throw signal.reason ?? new Error("Provider request was aborted.");

  const controller = new AbortController();
  const abortFromParent = () => controller.abort(signal.reason);
  signal?.addEventListener("abort", abortFromParent, { once: true });
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation({ signal: controller.signal })),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error("Provider request timed out.");
          error.name = "TimeoutError";
          controller.abort(error);
          reject(error);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    signal?.removeEventListener("abort", abortFromParent);
  }
}

export function extractProviderText(response) {
  if (typeof response === "string") return response.trim();
  const candidates = [
    response?.text,
    response?.output_text,
    response?.choices?.[0]?.message?.content,
    response?.choices?.[0]?.text,
    response?.content?.[0]?.text,
  ];
  const value = candidates.find((item) => typeof item === "string" && item.trim());
  return value?.trim() ?? "";
}

export function createProviderModelRegistry({ providerId, catalog, createSetup } = {}) {
  if (!providerId || !Array.isArray(catalog) || typeof createSetup !== "function") {
    throw new TypeError("providerId, catalog and createSetup are required.");
  }
  const entries = new Map(catalog.map((model) => [model.key, model]));
  if (entries.size !== catalog.length) throw new Error(`Duplicate model keys in ${providerId} catalogue.`);

  return Object.freeze({
    providerId,
    list() {
      return catalog.map((model) => Object.freeze({
        providerId,
        key: model.key,
        name: model.name ?? model.key,
        modelId: model.apiModelId ?? null,
        capability: model.capability,
        modality: Object.freeze([...(model.modality ?? [])]),
        tier: model.tier ?? null,
        status: model.status ?? "CATALOGUED",
        maxOutputTokens: model.maxOutputTokens ?? null,
        contextWindow: model.contextWindow ?? null,
        taskUtilities: Object.freeze((Array.isArray(model.taskUtilities) ? model.taskUtilities : []).map((utility) => Object.freeze({ id: utility.id, name: utility.name, instruction: utility.instruction, taskLevel: utility.taskLevel, category: utility.category }))),
      }));
    },
    get(modelKey) {
      return entries.has(modelKey) ? createSetup(modelKey) : null;
    },
    has(modelKey) {
      return entries.has(modelKey);
    },
    findByCapability(capability) {
      return catalog.filter((model) => model.capability === capability).map((model) => model.key);
    },
    create(modelKey) {
      if (!entries.has(modelKey)) {
        const error = new Error(`Unknown ${providerId} model key: ${modelKey}`);
        error.code = "AI_MODEL_UNKNOWN";
        throw error;
      }
      return createSetup(modelKey);
    },
  });
}
