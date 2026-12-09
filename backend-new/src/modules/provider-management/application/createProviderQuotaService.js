const PROVIDER_CAPABILITIES = Object.freeze({
  deepseek: { mode: "account-balance", source: "https://api.deepseek.com/user/balance" },
  openai: { mode: "permission-required", message: "OpenAI account usage requires organization-level usage permissions or an Admin API credential." },
  anthropic: { mode: "permission-required", message: "Anthropic usage and cost reports require an organization Admin API credential." },
  groq: { mode: "rate-limit-headers", message: "Groq exposes live rate-limit counters in inference response headers, not an account balance endpoint." },
  "google-gemini": { mode: "cloud-monitoring-required", message: "Gemini quota reporting requires Google Cloud project monitoring/quota access; the API key alone does not expose account balance." },
  "nvidia-nim": { mode: "not-exposed", message: "No supported account balance endpoint is configured for this NVIDIA NIM integration." },
  "custom": { mode: "not-supported", message: "This provider has no registered quota adapter." },
});

function safeBalance(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function toPlain(row) {
  return row?.toJSON ? row.toJSON() : row || {};
}

/**
 * Provider quota/account information is sourced only from documented provider
 * endpoints. Unsupported account-level quotas are explicitly labelled rather
 * than inferred from local token telemetry.
 */
export function createProviderQuotaService({ models, credentialResolver, rateLimitTelemetry = null, fetchImpl = globalThis.fetch, now = () => new Date(), timeoutMs = 10000 } = {}) {
  if (!models?.AIProvider || typeof models.AIProvider.findAll !== "function") {
    throw new TypeError("AIProvider model is required.");
  }
  if (!credentialResolver || typeof credentialResolver.resolve !== "function") {
    throw new TypeError("Provider credential resolver is required.");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("fetch implementation is required.");

  async function inspectDeepSeek(provider, checkedAt) {
    let credentials;
    try {
      credentials = await credentialResolver.resolve("deepseek", ["DEEPSEEK_API_KEY"]);
    } catch {
      return { providerId: "deepseek", providerName: provider.name, status: "CREDENTIAL_UNAVAILABLE", message: "Provider credential could not be resolved.", checkedAt };
    }
    if (!credentials?.value) {
      return { providerId: "deepseek", providerName: provider.name, status: "CREDENTIAL_NOT_CONFIGURED", message: "Configure a DeepSeek API key to retrieve account balance.", checkedAt };
    }
    try {
      const response = await fetchImpl("https://api.deepseek.com/user/balance", {
        method: "GET",
        headers: { authorization: `Bearer ${credentials.value}`, accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401 || response.status === 403) {
        return { providerId: "deepseek", providerName: provider.name, status: "PERMISSION_OR_AUTH_ERROR", message: "DeepSeek rejected the credential. Verify that the configured API key is valid.", checkedAt };
      }
      if (!response.ok) {
        return { providerId: "deepseek", providerName: provider.name, status: response.status === 429 ? "RATE_LIMITED" : "PROVIDER_ERROR", message: `DeepSeek balance endpoint returned HTTP ${response.status}.`, checkedAt, retryable: response.status === 429 || response.status >= 500 };
      }
      const balances = Array.isArray(body.balance_infos) ? body.balance_infos.map((item) => ({
        currency: String(item?.currency || "UNKNOWN").slice(0, 8),
        totalBalance: safeBalance(item?.total_balance),
        grantedBalance: safeBalance(item?.granted_balance),
        toppedUpBalance: safeBalance(item?.topped_up_balance),
      })) : [];
      const available = body.is_available === true;
      return {
        providerId: "deepseek",
        providerName: provider.name,
        status: available ? "AVAILABLE" : "INSUFFICIENT_BALANCE",
        accountAvailable: body.is_available === true,
        balances,
        source: "provider-account-api",
        checkedAt,
      };
    } catch (error) {
      return {
        providerId: "deepseek",
        providerName: provider.name,
        status: error?.name === "TimeoutError" ? "TIMEOUT" : "UNAVAILABLE",
        message: "DeepSeek account balance could not be retrieved. Check provider connectivity and retry.",
        checkedAt,
      };
    }
  }

  async function getSummary() {
    const rows = await models.AIProvider.findAll({ order: [["name", "ASC"]] });
    const checkedAt = now().toISOString();
    const providers = await Promise.all(rows.map(async (row) => {
      const provider = toPlain(row);
      const id = String(provider.slug || "").trim().toLowerCase();
      const capability = PROVIDER_CAPABILITIES[id] || PROVIDER_CAPABILITIES.custom;
      if (capability.mode === "account-balance") return inspectDeepSeek(provider, checkedAt);
      if (id === "groq" && rateLimitTelemetry?.getLatest) {
        const snapshot = await rateLimitTelemetry.getLatest();
        return {
          providerId: id,
          providerName: provider.name || "Groq",
          status: snapshot ? "RATE_LIMIT_HEADERS_AVAILABLE" : "WAITING_FOR_INFERENCE",
          message: snapshot ? "Latest counters observed from a real Groq inference response." : "Groq rate-limit counters appear after the first successful inference request.",
          source: snapshot?.source || "inference-response-headers",
          checkedAt,
          rateLimits: snapshot ? {
            modelKey: snapshot.modelKey || null,
            requestLimit: snapshot.requestLimit || null,
            requestsRemaining: snapshot.requestsRemaining || null,
            requestsReset: snapshot.requestsReset || null,
            tokenLimit: snapshot.tokenLimit || null,
            tokensRemaining: snapshot.tokensRemaining || null,
            tokensReset: snapshot.tokensReset || null,
            observedAt: snapshot.checkedAt || null,
          } : null,
        };
      }
      const status = capability.mode === "permission-required" ? "ADMIN_CREDENTIAL_REQUIRED"
        : capability.mode === "cloud-monitoring-required" ? "CLOUD_MONITORING_REQUIRED"
          : capability.mode === "rate-limit-headers" ? "RATE_LIMIT_HEADERS_ONLY"
            : "NOT_SUPPORTED";
      return {
        providerId: id || "unknown",
        providerName: provider.name || id || "Unknown provider",
        status,
        message: capability.message,
        source: "capability-registry",
        checkedAt,
      };
    }));
    const totals = providers.reduce((summary, item) => {
      summary.total += 1;
      summary[item.status] = (summary[item.status] || 0) + 1;
      return summary;
    }, { total: 0, AVAILABLE: 0, INSUFFICIENT_BALANCE: 0 });
    return Object.freeze({ checkedAt, totals: Object.freeze(totals), providers: Object.freeze(providers) });
  }

  return Object.freeze({ getSummary });
}
