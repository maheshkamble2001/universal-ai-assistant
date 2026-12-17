import test from "node:test";
import assert from "node:assert/strict";
import { createProviderUsageTrackedRegistry } from "./createProviderUsageTrackedRegistry.js";

test("records successful usage while preserving the provider response", async () => {
  const records = [];
  const expected = { reply: "Hello", usage: { inputTokens: 5, outputTokens: 7 } };
  const registry = { listModels: () => [], executeModel: async () => expected };
  let time = 100;
  const tracked = createProviderUsageTrackedRegistry({ registry, telemetry: { record: async (entry) => records.push(entry) }, now: () => time += 25 });
  assert.equal(await tracked.executeModel("openai", "gpt", {}), expected);
  assert.equal(records[0].success, true);
  assert.equal(records[0].latencyMs, 25);
  assert.deepEqual(records[0].usage, expected.usage);
});

test("attaches and records estimated cost when model pricing is configured", async () => {
  const records = [];
  const model = { key: "claude-haiku-5-5", pricing: { currency: "USD", inputPerMillionTokens: 0.1, outputPerMillionTokens: 0.5 } };
  const registry = {
    listModels: () => [model],
    executeModel: async () => ({ reply: "Done", usage: { inputTokens: 10000, outputTokens: 20000 } }),
  };
  const tracked = createProviderUsageTrackedRegistry({ registry, telemetry: { record: async (entry) => records.push(entry) } });
  const result = await tracked.executeModel("anthropic", model.key);
  assert.equal(result.estimatedCost.available, true);
  assert.equal(result.estimatedCost.estimatedCost, 0.011);
  assert.equal(records[0].estimatedCost.estimatedCost, 0.011);
});

test("records rate-limit failures and rethrows the original error", async () => {
  const records = [];
  const failure = Object.assign(new Error("Rate limited"), { status: 429 });
  const tracked = createProviderUsageTrackedRegistry({
    registry: { listModels: () => [], executeModel: async () => { throw failure; } },
    telemetry: { record: async (entry) => records.push(entry) },
  });
  await assert.rejects(tracked.executeModel("groq", "llama"), failure);
  assert.equal(records[0].success, false);
  assert.equal(records[0].statusCode, 429);
});


test("telemetry write failures never fail a successful provider response", async () => {
  const expected = { reply: "Still available", usage: { inputTokens: 2, outputTokens: 3 } };
  const warnings = [];
  const tracked = createProviderUsageTrackedRegistry({
    registry: { listModels: () => [], executeModel: async () => expected },
    telemetry: { record: async () => { throw Object.assign(new Error("Redis unavailable"), { code: "ECONNREFUSED" }); } },
    logger: { warn: (...args) => warnings.push(args) },
  });
  assert.equal(await tracked.executeModel("openai", "gpt-test"), expected);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0][0], "provider.usage.telemetry_write_failed");
  assert.equal(warnings[0][1].code, "ECONNREFUSED");
});

test("telemetry write failures do not replace the original provider failure", async () => {
  const providerError = Object.assign(new Error("Provider timeout"), { status: 504, code: "PROVIDER_TIMEOUT" });
  const tracked = createProviderUsageTrackedRegistry({
    registry: { listModels: () => [], executeModel: async () => { throw providerError; } },
    telemetry: { record: async () => { throw new Error("Redis unavailable"); } },
    logger: { warn() {} },
  });
  await assert.rejects(tracked.executeModel("groq", "llama"), (error) => error === providerError);
});

test("forwards provider inventory so dynamically registered providers remain discoverable", () => {
  const providers = [{ id: "custom-provider" }];
  const tracked = createProviderUsageTrackedRegistry({
    registry: { listModels: () => [], listProviders: () => providers, executeModel: async () => ({}) },
    telemetry: { record: async () => true },
  });
  assert.deepEqual(tracked.listProviders(), providers);
});
