import test from "node:test";
import assert from "node:assert/strict";
import { createProviderQuotaService } from "./createProviderQuotaService.js";

function makeService({ providers = [{ id: 1, name: "DeepSeek", slug: "deepseek" }], credential = "test-secret", fetchImpl } = {}) {
  return createProviderQuotaService({
    models: { AIProvider: { findAll: async () => providers } },
    credentialResolver: { resolve: async () => ({ value: credential, source: "database" }) },
    fetchImpl: fetchImpl || (async () => ({ ok: true, status: 200, json: async () => ({
      is_available: true,
      balance_infos: [{ currency: "USD", total_balance: "12.50", granted_balance: "2.50", topped_up_balance: "10.00" }],
    }) })),
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
}

test("retrieves and normalizes actual DeepSeek account balance without exposing credentials", async () => {
  let request;
  const service = makeService({ fetchImpl: async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, json: async () => ({
      is_available: true,
      balance_infos: [{ currency: "USD", total_balance: "12.50", granted_balance: "2.50", topped_up_balance: "10.00" }],
    }) };
  } });
  const result = await service.getSummary();
  assert.equal(request.url, "https://api.deepseek.com/user/balance");
  assert.equal(request.options.headers.authorization, "Bearer test-secret");
  assert.equal(result.providers[0].status, "AVAILABLE");
  assert.deepEqual(result.providers[0].balances[0], { currency: "USD", totalBalance: 12.5, grantedBalance: 2.5, toppedUpBalance: 10 });
  assert.equal(JSON.stringify(result).includes("test-secret"), false);
});

test("reports missing credentials without making an outbound request", async () => {
  let called = false;
  const service = makeService({ credential: null, fetchImpl: async () => { called = true; } });
  const result = await service.getSummary();
  assert.equal(called, false);
  assert.equal(result.providers[0].status, "CREDENTIAL_NOT_CONFIGURED");
});

test("distinguishes unsupported and permission-scoped providers", async () => {
  const service = makeService({ providers: [
    { id: 1, name: "OpenAI", slug: "openai" },
    { id: 2, name: "Anthropic", slug: "anthropic" },
    { id: 3, name: "Groq", slug: "groq" },
    { id: 4, name: "NVIDIA NIM", slug: "nvidia-nim" },
    { id: 5, name: "Other", slug: "other" },
  ] });
  const result = await service.getSummary();
  assert.deepEqual(result.providers.map((item) => item.status), [
    "ADMIN_CREDENTIAL_NOT_CONFIGURED", "ADMIN_CREDENTIAL_NOT_CONFIGURED", "RATE_LIMIT_HEADERS_ONLY", "NOT_SUPPORTED", "NOT_SUPPORTED",
  ]);
});

test("handles provider auth errors and malformed balance payloads safely", async () => {
  const denied = makeService({ fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ message: "no" }) }) });
  assert.equal((await denied.getSummary()).providers[0].status, "PERMISSION_OR_AUTH_ERROR");
  const malformed = makeService({ fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ is_available: true, balance_infos: [{ currency: "USD", total_balance: "NaN" }] }) }) });
  assert.equal((await malformed.getSummary()).providers[0].balances[0].totalBalance, null);
});

test("returns a controlled unavailable status when the provider times out", async () => {
  const service = makeService({ fetchImpl: async () => { const error = new Error("timeout"); error.name = "TimeoutError"; throw error; } });
  assert.equal((await service.getSummary()).providers[0].status, "TIMEOUT");
});

test("returns latest observed Groq request and token rate-limit counters", async () => {
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "Groq", slug: "groq" }] } },
    credentialResolver: { resolve: async () => ({ value: "unused" }) },
    rateLimitTelemetry: { getLatest: async () => ({
      providerId: "groq", modelKey: "gpt-oss-20b", requestLimit: "1000",
      requestsRemaining: "950", requestsReset: "1m", tokenLimit: "6000",
      tokensRemaining: "5800", tokensReset: "2s",
      checkedAt: "2026-12-09T10:00:00.000Z", source: "inference-response-headers",
    }) },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary();
  assert.equal(result.providers[0].status, "RATE_LIMIT_HEADERS_AVAILABLE");
  assert.equal(result.providers[0].rateLimits.requestsRemaining, "950");
  assert.equal(result.providers[0].rateLimits.tokensRemaining, "5800");
});

test("reports Groq as waiting until an inference response supplies rate-limit headers", async () => {
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "Groq", slug: "groq" }] } },
    credentialResolver: { resolve: async () => ({ value: "unused" }) },
    rateLimitTelemetry: { getLatest: async () => null },
  });
  assert.equal((await service.getSummary()).providers[0].status, "WAITING_FOR_INFERENCE");
});

test("retrieves OpenAI organization costs only with the separate admin credential", async () => {
  let request;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "OpenAI", slug: "openai" }] } },
    credentialResolver: { resolve: async () => ({ value: "normal-runtime-key" }) },
    env: { OPENAI_ADMIN_API_KEY: "org-admin-key" },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200, json: async () => ({ data: [{ results: [
        { amount: { value: 1.25, currency: "usd" } },
        { amount: { value: 0.75, currency: "usd" } },
      ] }] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary();
  assert.match(request.url, /\/v1\/organization\/costs\?/);
  assert.equal(request.options.headers.authorization, "Bearer org-admin-key");
  assert.equal(result.providers[0].status, "USAGE_REPORT_AVAILABLE");
  assert.deepEqual(result.providers[0].costs, [{ currency: "USD", amount: 2 }]);
  assert.equal(JSON.stringify(result).includes("org-admin-key"), false);
});

test("reports OpenAI admin credential as missing instead of using the runtime API key", async () => {
  let called = false;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "OpenAI", slug: "openai" }] } },
    credentialResolver: { resolve: async () => ({ value: "normal-runtime-key" }) },
    env: {},
    fetchImpl: async () => { called = true; },
  });
  assert.equal((await service.getSummary()).providers[0].status, "ADMIN_CREDENTIAL_NOT_CONFIGURED");
  assert.equal(called, false);
});

test("retrieves Anthropic organization token usage with the separate admin credential", async () => {
  let request;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "Anthropic", slug: "anthropic" }] } },
    credentialResolver: { resolve: async () => ({ value: "normal-runtime-key" }) },
    env: { ANTHROPIC_ADMIN_API_KEY: "anthropic-admin-key" },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200, json: async () => ({ data: [{ results: [
        { model: "claude-test", uncached_input_tokens: 100, output_tokens: 40, cache_read_input_tokens: 5, cache_creation_input_tokens: 10 },
      ] }] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary();
  assert.match(request.url, /\/v1\/organizations\/usage_report\/messages\?/);
  assert.equal(request.options.headers["x-api-key"], "anthropic-admin-key");
  assert.equal(request.options.headers["anthropic-version"], "2026-10-21");
  assert.equal(result.providers[0].status, "USAGE_REPORT_AVAILABLE");
  assert.equal(result.providers[0].usage.inputTokens, 100);
  assert.equal(result.providers[0].usage.outputTokens, 40);
  assert.equal(result.providers[0].models[0].model, "claude-test");
  assert.equal(JSON.stringify(result).includes("anthropic-admin-key"), false);
});

test("prefers encrypted database organization credentials over environment fallback for OpenAI reports", async () => {
  let authorization;
  let runtimeResolverCalled = false;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "OpenAI", slug: "openai" }] } },
    credentialResolver: {
      resolve: async () => { runtimeResolverCalled = true; return { value: "inference-key" }; },
      resolveReporting: async () => ({ value: "encrypted-db-admin-key", source: "database" }),
    },
    env: { OPENAI_ADMIN_API_KEY: "env-admin-key" },
    fetchImpl: async (_url, options) => {
      authorization = options.headers.authorization;
      return { ok: true, status: 200, json: async () => ({ data: [] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary();
  assert.equal(authorization, "Bearer encrypted-db-admin-key");
  assert.equal(runtimeResolverCalled, false);
  assert.equal(result.providers[0].status, "USAGE_REPORT_AVAILABLE");
});

test("prefers encrypted database organization credentials over environment fallback for Anthropic reports", async () => {
  let apiKey;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "Anthropic", slug: "anthropic" }] } },
    credentialResolver: {
      resolve: async () => ({ value: "inference-key" }),
      resolveReporting: async () => ({ value: "encrypted-db-anthropic-admin-key", source: "database" }),
    },
    env: { ANTHROPIC_ADMIN_API_KEY: "env-admin-key" },
    fetchImpl: async (_url, options) => {
      apiKey = options.headers["x-api-key"];
      return { ok: true, status: 200, json: async () => ({ data: [] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary();
  assert.equal(apiKey, "encrypted-db-anthropic-admin-key");
  assert.equal(result.providers[0].status, "USAGE_REPORT_AVAILABLE");
});

test("paginates OpenAI organization cost reports and honors the selected 14-day range", async () => {
  const requests = [];
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "OpenAI", slug: "openai" }] } },
    credentialResolver: { resolve: async () => null, resolveReporting: async () => ({ value: "org-key", source: "database" }) },
    fetchImpl: async (url) => {
      requests.push(new URL(url));
      const page = new URL(url).searchParams.get("page");
      return { ok: true, status: 200, json: async () => (page
        ? { has_more: false, data: [{ results: [{ amount: { value: 2, currency: "usd" } }] }] }
        : { has_more: true, next_page: "cursor-two", data: [{ results: [{ amount: { value: 1, currency: "usd" } }] }] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary({ periodDays: 14 });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].searchParams.get("limit"), "14");
  assert.equal(requests[0].searchParams.get("end_time"), String(Math.floor(new Date("2026-12-09T10:00:00.000Z").getTime() / 1000)));
  assert.equal(requests[1].searchParams.get("page"), "cursor-two");
  assert.equal(result.periodDays, 14);
  assert.equal(result.providers[0].periodDays, 14);
  assert.equal(result.providers[0].pageCount, 2);
  assert.equal(result.providers[0].paginationIncomplete, false);
  assert.deepEqual(result.providers[0].costs, [{ currency: "USD", amount: 3 }]);
});

test("paginates Anthropic organization usage reports and sums all returned pages", async () => {
  const requests = [];
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "Anthropic", slug: "anthropic" }] } },
    credentialResolver: { resolve: async () => null, resolveReporting: async () => ({ value: "org-key", source: "database" }) },
    fetchImpl: async (url) => {
      requests.push(new URL(url));
      const page = new URL(url).searchParams.get("page");
      return { ok: true, status: 200, json: async () => (page
        ? { has_more: false, data: [{ results: [{ model: "claude-x", uncached_input_tokens: 30, output_tokens: 10 }] }] }
        : { has_more: true, next_page: "anthropic-cursor-2", data: [{ results: [{ model: "claude-x", uncached_input_tokens: 20, output_tokens: 5 }] }] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary({ periodDays: 30 });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].searchParams.get("limit"), "30");
  assert.equal(requests[1].searchParams.get("page"), "anthropic-cursor-2");
  assert.equal(result.providers[0].periodDays, 30);
  assert.equal(result.providers[0].usage.inputTokens, 50);
  assert.equal(result.providers[0].usage.outputTokens, 15);
  assert.equal(result.providers[0].models[0].inputTokens, 50);
});

test("caps requested report periods at 30 days and pagination at the configured maximum", async () => {
  let requests = 0;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "OpenAI", slug: "openai" }] } },
    credentialResolver: { resolve: async () => null, resolveReporting: async () => ({ value: "org-key" }) },
    maxReportPages: 2,
    fetchImpl: async () => {
      requests += 1;
      return { ok: true, status: 200, json: async () => ({ has_more: true, next_page: "next-" + requests, data: [] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary({ periodDays: 365 });
  assert.equal(result.periodDays, 30);
  assert.equal(requests, 2);
  assert.equal(result.providers[0].paginationIncomplete, true);
});

test("uses the selected reporting period in Anthropic request parameters", async () => {
  let requestedUrl;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "Anthropic", slug: "anthropic" }] } },
    credentialResolver: { resolve: async () => null, resolveReporting: async () => ({ value: "org-key" }) },
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return { ok: true, status: 200, json: async () => ({ data: [] }) };
    },
    now: () => new Date("2026-12-09T10:00:00.000Z"),
  });
  const result = await service.getSummary({ periodDays: 14 });
  assert.equal(requestedUrl.searchParams.get("limit"), "14");
  assert.equal(result.providers[0].periodDays, 14);
  assert.equal(result.providers[0].reportPeriod.start, "2026-11-25T10:00:00.000Z");
});

test("reports encrypted reporting credential decryption failures without attempting provider requests", async () => {
  let called = false;
  const service = createProviderQuotaService({
    models: { AIProvider: { findAll: async () => [{ name: "OpenAI", slug: "openai" }] } },
    credentialResolver: { resolve: async () => null, resolveReporting: async () => { throw new Error("decrypt failed"); } },
    fetchImpl: async () => { called = true; },
  });
  const result = await service.getSummary();
  assert.equal(result.providers[0].status, "CREDENTIAL_UNAVAILABLE");
  assert.equal(called, false);
});
