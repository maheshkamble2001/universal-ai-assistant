import test from "node:test";
import assert from "node:assert/strict";
import { createProviderUsageTelemetry } from "./createProviderUsageTelemetry.js";

function createRedisMock() {
  const hashes = new Map();
  return {
    multi() {
      const operations = [];
      return {
        hIncrBy(key, field, value) { operations.push(() => { const hash = hashes.get(key) || {}; hash[field] = (Number(hash[field]) || 0) + value; hashes.set(key, hash); }); return this; },
        expire() { return this; },
        async exec() { operations.forEach((operation) => operation()); return []; },
      };
    },
    async hGetAll(key) { return hashes.get(key) || {}; },
  };
}

test("records provider usage, latency, token counts, estimated cost and rate limits", async () => {
  const redis = createRedisMock();
  const telemetry = createProviderUsageTelemetry({ redis, now: () => new Date("2026-12-09T10:00:00.000Z") });
  assert.equal(await telemetry.record({
    providerId: "google-gemini", modelKey: "gemini-flash", success: true,
    latencyMs: 240, usage: { inputTokens: 120, outputTokens: 80 },
    estimatedCost: { available: true, currency: "USD", estimatedCost: 0.000052 },
  }), true);
  assert.equal(await telemetry.record({ providerId: "google-gemini", modelKey: "gemini-flash", success: false, latencyMs: 60, statusCode: 429 }), true);
  const summary = await telemetry.getSummary({ days: 1 });
  assert.equal(summary.available, true);
  assert.deepEqual(summary.totals, {
    requests: 2, succeeded: 1, failed: 1, rateLimited: 1,
    inputTokens: 120, outputTokens: 80, estimatedCostUsd: 0.000052,
    pricedRequests: 1, averageLatencyMs: 150,
  });
  assert.equal(summary.providers[0].models[0].requests, 2);
  assert.equal(summary.providers[0].estimatedCostUsd, 0.000052);
  assert.equal(summary.providers[0].models[0].estimatedCostUsd, 0.000052);
});

test("does not invent costs when model pricing is not configured", async () => {
  const redis = createRedisMock();
  const telemetry = createProviderUsageTelemetry({ redis, now: () => new Date("2026-12-09T10:00:00.000Z") });
  await telemetry.record({ providerId: "openai", modelKey: "unknown-model", success: true, usage: { inputTokens: 10, outputTokens: 10 } });
  const summary = await telemetry.getSummary({ days: 1 });
  assert.equal(summary.totals.estimatedCostUsd, null);
  assert.equal(summary.totals.pricedRequests, 0);
});

test("degrades gracefully when Redis telemetry is unavailable", async () => {
  const telemetry = createProviderUsageTelemetry();
  assert.equal(await telemetry.record({ providerId: "openai", modelKey: "gpt", success: true }), false);
  const summary = await telemetry.getSummary();
  assert.equal(summary.available, false);
  assert.equal(summary.totals.requests, 0);
  assert.equal(summary.totals.estimatedCostUsd, null);
});
