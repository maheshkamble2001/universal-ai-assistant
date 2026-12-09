import test from "node:test";
import assert from "node:assert/strict";
import { createProviderRateLimitTelemetry, normalizeGroqRateLimitHeaders } from "./createProviderRateLimitTelemetry.js";

function headers(values) { return { get: (key) => values[key] ?? null }; }

test("normalizes only documented Groq request and token rate-limit headers", () => {
  const result = normalizeGroqRateLimitHeaders(headers({
    "x-ratelimit-limit-requests": "1000",
    "x-ratelimit-remaining-requests": "998",
    "x-ratelimit-reset-requests": "2s",
    "x-ratelimit-limit-tokens": "6000",
    "x-ratelimit-remaining-tokens": "5800",
    authorization: "secret",
  }), { checkedAt: "2026-12-09T10:00:00.000Z", modelKey: "llama" });
  assert.equal(result.requestsRemaining, "998");
  assert.equal(result.tokensRemaining, "5800");
  assert.equal(JSON.stringify(result).includes("secret"), false);
});

test("stores latest Groq rate-limit snapshot in Redis and reads it back", async () => {
  const hashes = new Map();
  const redis = {
    hSet: async (key, value) => hashes.set(key, value),
    hGetAll: async (key) => hashes.get(key) || {},
    expire: async () => 1,
  };
  const service = createProviderRateLimitTelemetry({ redis, now: () => new Date("2026-12-09T10:00:00.000Z") });
  assert.equal(await service.record(headers({ "x-ratelimit-remaining-requests": "42" }), { modelKey: "llama" }), true);
  const result = await service.getLatest();
  assert.equal(result.requestsRemaining, "42");
  assert.equal(result.modelKey, "llama");
});

test("does not create a snapshot when no rate-limit headers are present", async () => {
  const service = createProviderRateLimitTelemetry();
  assert.equal(await service.record(headers({})), false);
  assert.equal(await service.getLatest(), null);
});
