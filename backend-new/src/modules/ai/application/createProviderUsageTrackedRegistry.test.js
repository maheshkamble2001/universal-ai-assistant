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
