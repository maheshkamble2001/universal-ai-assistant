import test from "node:test";
import assert from "node:assert/strict";
import { createProviderHealthMonitor } from "./createProviderHealthMonitor.js";

function fixture() {
  const providers = [{ id: 1, slug: "groq" }, { id: 2, slug: "openai" }];
  const records = [
    { id: 11, provider_id: 1, model_key: "llama-3.3-70b" },
    { id: 12, provider_id: 2, model_key: "gpt-4.1-mini" },
  ];
  const logs = [];
  const updates = [];
  const models = {
    AIProvider: { findAll: async (options) => {
      assert.deepEqual(options.where, { is_enabled: 1 });
      return providers;
    } },
    AIModel: {
      findAll: async (options) => {
        assert.deepEqual(options.where, { provider_id: [1, 2], is_enabled: 1 });
        return records;
      },
      update: async (values, options) => { updates.push({ values, options }); },
    },
    AIModelTestLog: { create: async (entry) => { logs.push(entry); } },
  };
  return { models, logs, updates };
}

test("health monitor checks only enabled models of active providers and saves existing test history", async () => {
  const { models, logs, updates } = fixture();
  const calls = [];
  const monitor = createProviderHealthMonitor({
    models,
    registry: {
      testModel: async (providerId, modelKey) => {
        calls.push([providerId, modelKey]);
        return {
          success: providerId === "groq",
          providerId,
          modelKey,
          code: providerId === "groq" ? undefined : "RATE_LIMITED",
          message: providerId === "groq" ? undefined : "HTTP 429",
          latencyMs: 123,
          testedAt: "2026-12-09T10:00:00.000Z",
        };
      },
    },
  });

  const result = await monitor.runOnce();
  assert.equal(result.status, "COMPLETED");
  assert.equal(result.tested, 2);
  assert.equal(result.succeeded, 1);
  assert.equal(result.failed, 1);
  assert.deepEqual(calls, [["groq", "llama-3.3-70b"], ["openai", "gpt-4.1-mini"]]);
  assert.equal(logs.length, 2);
  assert.equal(logs[0].success, 1);
  assert.equal(logs[1].success, 0);
  assert.equal(logs[1].message, "HTTP 429");
  assert.equal(updates.length, 2);
  assert.equal(updates[0].values.last_test_status, "passed");
  assert.equal(updates[1].values.last_test_status, "failed");
});

test("health monitor safely reports an empty active-provider set", async () => {
  const { models } = fixture();
  models.AIProvider.findAll = async () => [];
  const monitor = createProviderHealthMonitor({ models, registry: { testModel: async () => null } });
  const result = await monitor.runOnce();
  assert.deepEqual(result, { status: "COMPLETED", tested: 0, succeeded: 0, failed: 0, results: [] });
});

test("health monitor prevents overlapping runs", async () => {
  const { models } = fixture();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const monitor = createProviderHealthMonitor({
    models,
    registry: { testModel: async () => { await gate; return { success: true, latencyMs: 1 }; } },
  });
  const first = monitor.runOnce();
  await new Promise((resolve) => setImmediate(resolve));
  const second = await monitor.runOnce();
  assert.equal(second.status, "SKIPPED");
  release();
  const completed = await first;
  assert.equal(completed.tested, 2);
});
