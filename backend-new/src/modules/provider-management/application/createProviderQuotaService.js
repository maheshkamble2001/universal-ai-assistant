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
export function createProviderQuotaService({ models, credentialResolver, rateLimitTelemetry = null, env = process.env, fetchImpl = globalThis.fetch, now = () => new Date(), timeoutMs = 10000, maxReportPages = 10 } = {}) {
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

  async function fetchProviderReport(url, options, provider, checkedAt) {
    try {
      const response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401 || response.status === 403) {
        return { providerId: provider.slug, providerName: provider.name, status: "PERMISSION_OR_AUTH_ERROR", message: "The provider rejected the reporting credential or it lacks analytics permissions.", checkedAt };
      }
      if (!response.ok) {
        return { providerId: provider.slug, providerName: provider.name, status: response.status === 429 ? "RATE_LIMITED" : "PROVIDER_ERROR", message: `${provider.name} reporting endpoint returned HTTP ${response.status}.`, checkedAt, retryable: response.status === 429 || response.status >= 500 };
      }
      return { body, checkedAt };
    } catch (error) {
      return { providerId: provider.slug, providerName: provider.name, status: error?.name === "TimeoutError" ? "TIMEOUT" : "UNAVAILABLE", message: `${provider.name} usage report could not be retrieved. Check connectivity and retry.`, checkedAt };
    }
  }

  async function fetchPaginatedProviderReport(url, options, provider, checkedAt) {
    const parsed = new URL(url);
    const rows = [];
    const seen = new Set();
    let cursor = null;
    let pageCount = 0;
    let finalBody = {};
    while (pageCount < maxReportPages) {
      if (cursor) parsed.searchParams.set("page", cursor);
      const result = await fetchProviderReport(parsed.toString(), options, provider, checkedAt);
      if (result.body === undefined) return result;
      finalBody = result.body;
      if (Array.isArray(finalBody.data)) rows.push(...finalBody.data);
      pageCount += 1;
      const next = typeof finalBody.next_page === "string" ? finalBody.next_page.trim() : "";
      const hasMore = finalBody.has_more === true;
      if (!hasMore || !next || seen.has(next)) break;
      seen.add(next);
      cursor = next;
    }
    const next = typeof finalBody.next_page === "string" ? finalBody.next_page.trim() : "";
    const paginationIncomplete = finalBody.has_more === true;
    return { body: { ...finalBody, data: rows }, checkedAt, pageCount, paginationIncomplete };
  }

  async function inspectOpenAI(provider, checkedAt, periodDays) {
    let reportingCredential;
    try {
      reportingCredential = typeof credentialResolver.resolveReporting === "function"
        ? await credentialResolver.resolveReporting("openai", ["OPENAI_ADMIN_API_KEY"])
        : { value: String(env?.OPENAI_ADMIN_API_KEY || "").trim() || null };
    } catch {
      return { providerId: "openai", providerName: provider.name, status: "CREDENTIAL_UNAVAILABLE", message: "The encrypted OpenAI organization reporting credential could not be resolved.", checkedAt };
    }
    const apiKey = reportingCredential?.value;
    if (!apiKey) return { providerId: "openai", providerName: provider.name, status: "ADMIN_CREDENTIAL_NOT_CONFIGURED", message: "Configure the separate OpenAI organization reporting credential in Provider Credentials or OPENAI_ADMIN_API_KEY.", checkedAt };
    const end = now();
    const start = new Date(end.getTime() - periodDays * 24 * 60 * 60 * 1000);
    const params = new URLSearchParams({ start_time: String(Math.floor(start.getTime() / 1000)), end_time: String(Math.floor(end.getTime() / 1000)), bucket_width: "1d", limit: String(Math.min(periodDays, 30)) });
    const result = await fetchPaginatedProviderReport("https://api.openai.com/v1/organization/costs?" + params, {
      method: "GET", headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
    }, provider, checkedAt);
    if (result.body === undefined) return result;
    const totals = new Map();
    for (const bucket of Array.isArray(result.body.data) ? result.body.data : []) {
      for (const item of Array.isArray(bucket.results) ? bucket.results : []) {
        const currency = String(item?.amount?.currency || "unknown").toUpperCase().slice(0, 8);
        const amount = Number(item?.amount?.value);
        if (Number.isFinite(amount) && amount >= 0) totals.set(currency, (totals.get(currency) || 0) + amount);
      }
    }
    return {
      providerId: "openai", providerName: provider.name, status: "USAGE_REPORT_AVAILABLE",
      source: "openai-organization-costs-api", periodDays, reportPeriod: { start: start.toISOString(), end: end.toISOString() }, pageCount: result.pageCount, paginationIncomplete: result.paginationIncomplete,
      costs: [...totals.entries()].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 1e6) / 1e6 })),
      checkedAt,
    };
  }

  async function inspectAnthropic(provider, checkedAt, periodDays) {
    let reportingCredential;
    try {
      reportingCredential = typeof credentialResolver.resolveReporting === "function"
        ? await credentialResolver.resolveReporting("anthropic", ["ANTHROPIC_ADMIN_API_KEY"])
        : { value: String(env?.ANTHROPIC_ADMIN_API_KEY || "").trim() || null };
    } catch {
      return { providerId: "anthropic", providerName: provider.name, status: "CREDENTIAL_UNAVAILABLE", message: "The encrypted Anthropic organization reporting credential could not be resolved.", checkedAt };
    }
    const apiKey = reportingCredential?.value;
    if (!apiKey) return { providerId: "anthropic", providerName: provider.name, status: "ADMIN_CREDENTIAL_NOT_CONFIGURED", message: "Configure the separate Anthropic organization reporting credential in Provider Credentials or ANTHROPIC_ADMIN_API_KEY.", checkedAt };
    const end = now();
    const start = new Date(end.getTime() - periodDays * 24 * 60 * 60 * 1000);
    const params = new URLSearchParams({
      starting_at: start.toISOString(),
      ending_at: end.toISOString(),
      bucket_width: "1d",
      limit: String(Math.min(periodDays, 31)),
    });
    params.append("group_by[]", "model");
    const result = await fetchPaginatedProviderReport("https://api.anthropic.com/v1/organizations/usage_report/messages?" + params, {
      method: "GET",
      headers: { "x-api-key": apiKey, "anthropic-version": "2026-10-21", accept: "application/json" },
    }, provider, checkedAt);
    if (result.body === undefined) return result;
    const totals = { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
    const modelsByName = new Map();
    for (const bucket of Array.isArray(result.body.data) ? result.body.data : []) {
      for (const item of Array.isArray(bucket.results) ? bucket.results : []) {
        const input = Number(item?.uncached_input_tokens ?? item?.input_tokens ?? 0);
        const output = Number(item?.output_tokens ?? 0);
        const cacheRead = Number(item?.cache_read_input_tokens ?? 0);
        const cacheCreation = Number(item?.cache_creation_input_tokens ?? 0);
        for (const [key, value] of [["inputTokens", input], ["outputTokens", output], ["cacheReadInputTokens", cacheRead], ["cacheCreationInputTokens", cacheCreation]]) {
          if (Number.isFinite(value) && value > 0) totals[key] += value;
        }
        const model = String(item?.model || "all-models").slice(0, 120);
        const current = modelsByName.get(model) || { model, inputTokens: 0, outputTokens: 0 };
        if (Number.isFinite(input) && input > 0) current.inputTokens += input;
        if (Number.isFinite(output) && output > 0) current.outputTokens += output;
        modelsByName.set(model, current);
      }
    }
    return {
      providerId: "anthropic", providerName: provider.name, status: "USAGE_REPORT_AVAILABLE",
      source: "anthropic-organization-usage-report-api", periodDays, reportPeriod: { start: start.toISOString(), end: end.toISOString() }, pageCount: result.pageCount, paginationIncomplete: result.paginationIncomplete,
      usage: totals, models: [...modelsByName.values()], checkedAt,
    };
  }

  async function getSummary({ periodDays = 7 } = {}) {
    const normalizedPeriodDays = Math.max(1, Math.min(30, Number.parseInt(periodDays, 10) || 7));
    const rows = await models.AIProvider.findAll({ order: [["name", "ASC"]] });
    const checkedAt = now().toISOString();
    const providers = await Promise.all(rows.map(async (row) => {
      const provider = toPlain(row);
      const id = String(provider.slug || "").trim().toLowerCase();
      const capability = PROVIDER_CAPABILITIES[id] || PROVIDER_CAPABILITIES.custom;
      if (capability.mode === "account-balance") return inspectDeepSeek(provider, checkedAt);
      if (id === "openai") return inspectOpenAI(provider, checkedAt, normalizedPeriodDays);
      if (id === "anthropic") return inspectAnthropic(provider, checkedAt, normalizedPeriodDays);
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
    return Object.freeze({ checkedAt, periodDays: normalizedPeriodDays, totals: Object.freeze(totals), providers: Object.freeze(providers) });
  }

  return Object.freeze({ getSummary });
}
