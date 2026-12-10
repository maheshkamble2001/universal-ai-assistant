const HEADER_FIELDS = Object.freeze({
  "x-ratelimit-limit-requests": "requestLimit",
  "x-ratelimit-remaining-requests": "requestsRemaining",
  "x-ratelimit-reset-requests": "requestsReset",
  "x-ratelimit-limit-tokens": "tokenLimit",
  "x-ratelimit-remaining-tokens": "tokensRemaining",
  "x-ratelimit-reset-tokens": "tokensReset",
});

function safeHeader(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length > 80 ? null : text;
}

export function normalizeGroqRateLimitHeaders(headers, { checkedAt = new Date().toISOString(), modelKey = null } = {}) {
  if (!headers || typeof headers.get !== "function") return null;
  const values = {};
  for (const [header, field] of Object.entries(HEADER_FIELDS)) {
    const value = safeHeader(headers.get(header));
    if (value !== null) values[field] = value;
  }
  if (!Object.keys(values).length) return null;
  return Object.freeze({ providerId: "groq", modelKey: modelKey ? String(modelKey).slice(0, 120) : null, ...values, checkedAt, source: "inference-response-headers" });
}

/** Stores only documented rate-limit counters, never request content or credentials. */
export function createProviderRateLimitTelemetry({ redis = null, now = () => new Date(), retentionSeconds = 86400, logger = console } = {}) {
  const client = redis?.client ?? redis;
  let latest = null;
  async function record(headers, metadata = {}) {
    const snapshot = normalizeGroqRateLimitHeaders(headers, { checkedAt: now().toISOString(), ...metadata });
    if (!snapshot) return false;
    latest = snapshot;
    if (!client || typeof client.hSet !== "function") return true;
    try {
      await client.hSet("ai-provider-rate-limits:groq", Object.fromEntries(Object.entries(snapshot).map(([key, value]) => [key, value === null ? "" : String(value)])));
      await client.expire?.("ai-provider-rate-limits:groq", retentionSeconds);
      return true;
    } catch (error) {
      logger.warn?.("provider.rate_limit.telemetry_write_failed", { code: error?.code || "REDIS_RATE_LIMIT_WRITE_FAILED" });
      return false;
    }
  }
  async function getLatest() {
    if (client && typeof client.hGetAll === "function") {
      try {
        const value = await client.hGetAll("ai-provider-rate-limits:groq");
        if (value && Object.keys(value).length) return Object.freeze({ ...value, requestLimit: value.requestLimit || null, requestsRemaining: value.requestsRemaining || null, requestsReset: value.requestsReset || null, tokenLimit: value.tokenLimit || null, tokensRemaining: value.tokensRemaining || null, tokensReset: value.tokensReset || null });
      } catch (error) {
        logger.warn?.("provider.rate_limit.telemetry_read_failed", { code: error?.code || "REDIS_RATE_LIMIT_READ_FAILED" });
      }
    }
    return latest;
  }
  return Object.freeze({ record, getLatest });
}
