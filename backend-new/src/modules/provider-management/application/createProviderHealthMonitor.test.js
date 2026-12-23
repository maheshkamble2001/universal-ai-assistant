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
      if (options.where?.is_enabled === 1) return providers;
      if (options.where?.slug) return providers.filter((item) => options.where.slug.includes(item.slug));
      return providers;
    } },
    AIModel: {
      findAll: async (options) => {
        if (options.where?.is_enabled === 1) return records;
        if (options.where?.provider_id && options.where?.model_key) {
          return records.filter((item) => options.where.provider_id.includes(item.provider_id)
            && options.where.model_key.includes(item.model_key));
        }
        return records;
      },
      update: async (values, options) => { updates.push({ values, options }); },
    },
    AIModelTestLog: {
      create: async (entry) => { logs.push(entry); },
      findAll: async (options) => logs
        .filter((entry) => Number(entry.model_id) === Number(options.where.model_id))
        .sort((a, b) => String(b.tested_at).localeCompare(String(a.tested_at)) || Number(b.id || 0) - Number(a.id || 0))
        .slice(0, options.limit),
    },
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


test("circuit state opens after three consecutive failed health checks and closes after a success", async () => {
  const { models, logs } = fixture();
  logs.push(
    { id: 1, model_id: 11, success: 0, tested_at: "2026-12-23T10:03:00.000Z" },
    { id: 2, model_id: 11, success: 0, tested_at: "2026-12-23T10:02:00.000Z" },
    { id: 3, model_id: 11, success: 0, tested_at: "2026-12-23T10:01:00.000Z" },
    { id: 4, model_id: 12, success: 0, tested_at: "2026-12-23T10:03:00.000Z" },
    { id: 5, model_id: 12, success: 0, tested_at: "2026-12-23T10:02:00.000Z" },
  );
  const monitor = createProviderHealthMonitor({
    models,
    registry: { testModel: async () => null },
    now: () => Date.parse("2026-12-23T10:03:30.000Z"),
  });
  assert.deepEqual(await monitor.getUnhealthyProviders([
    { providerId: "groq", modelKey: "llama-3.3-70b" },
    { providerId: "openai", modelKey: "gpt-4.1-mini" },
  ]), ["groq"]);

  logs.unshift({ id: 6, model_id: 11, success: 1, tested_at: "2026-12-23T10:04:00.000Z" });
  assert.deepEqual(await monitor.getUnhealthyProviders([
    { providerId: "groq", modelKey: "llama-3.3-70b" },
  ]), []);
});

test("circuit state fails open when health history cannot be read", async () => {
  const { models } = fixture();
  models.AIModelTestLog.findAll = async () => { throw new Error("database temporarily unavailable"); };
  const warnings = [];
  const monitor = createProviderHealthMonitor({
    models,
    registry: { testModel: async () => null },
    logger: { warn: (...args) => warnings.push(args) },
  });
  assert.deepEqual(await monitor.getUnhealthyProviders([
    { providerId: "groq", modelKey: "llama-3.3-70b" },
  ]), []);
  assert.equal(warnings[0][0], "provider.health.circuit_read_failed");
});


test("circuit allows a half-open routing attempt after the health-check cooldown", async () => {
  const { models, logs } = fixture();
  logs.push(
    { id: 1, model_id: 11, success: 0, tested_at: "2026-12-23T10:01:00.000Z" },
    { id: 2, model_id: 11, success: 0, tested_at: "2026-12-23T10:02:00.000Z" },
    { id: 3, model_id: 11, success: 0, tested_at: "2026-12-23T10:03:00.000Z" },
  );
  const monitor = createProviderHealthMonitor({
    models,
    registry: { testModel: async () => null },
    cooldownMs: 900_000,
    now: () => Date.parse("2026-12-23T10:20:00.000Z"),
  });

  assert.deepEqual(await monitor.getUnhealthyProviders([
    { providerId: "groq", modelKey: "llama-3.3-70b" },
  ]), []);
});
