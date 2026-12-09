import test from "node:test";
import assert from "node:assert/strict";
import { createChatAIDynamicTaskExecutor } from "./createChatAIDynamicTaskExecutor.js";

test("disabled mode delegates unchanged to existing Main AI executor", async () => {
  const calls = [];
  const fallbackExecutor = { execute: async (input) => { calls.push(input); return { reply: "main-ai" }; } };
  const executor = createChatAIDynamicTaskExecutor({ fallbackExecutor, enabled: false });
  const input = { prompt: "hello", responseLanguage: "en" };
  assert.deepEqual(await executor.execute(input), { reply: "main-ai" });
  assert.deepEqual(calls, [input]);
});

test("dynamic mode selects lower-cost and healthier configured models for Chat AI only", async () => {
  const calls = [];
  const fallbackExecutor = { execute: async () => ({ reply: "fallback" }) };
  const registry = {
    listModels: () => [
      { providerId: "premium", key: "expensive", capability: "chat-completion", configured: true, tier: "premium", status: "AVAILABLE" },
      { providerId: "economy", key: "cheap", capability: "chat-completion", configured: true, tier: "free", status: "AVAILABLE" },
    ],
    executeModel: async (providerId, key) => { calls.push(providerId + ":" + key); return { reply: "dynamic reply", provider: providerId, model: key, usage: { inputTokens: 4 } }; },
  };
  const telemetry = { getSummary: async () => ({ providers: [{ providerId: "economy", models: [{ modelKey: "cheap", requests: 10, failed: 8, rateLimited: 6, averageLatencyMs: 4000 }] }] }) };
  const executor = createChatAIDynamicTaskExecutor({ fallbackExecutor, registry, telemetry, enabled: true });
  const result = await executor.execute({ prompt: "hello" });
  assert.deepEqual(calls, ["premium:expensive"]);
  assert.equal(result.routing.mode, "chat-dynamic");
  assert.equal(result.reply, "dynamic reply");
});

test("dynamic mode falls back to the existing executor when every provider fails", async () => {
  const registry = {
    listModels: () => [{ providerId: "broken", key: "model", capability: "chat-completion", configured: true, status: "AVAILABLE" }],
    executeModel: async () => { throw Object.assign(new Error("limited"), { status: 429 }); },
  };
  const executor = createChatAIDynamicTaskExecutor({
    fallbackExecutor: { execute: async () => ({ reply: "fallback reply" }) },
    registry, enabled: true,
  });
  assert.deepEqual(await executor.execute({ prompt: "hello" }), { reply: "fallback reply" });
});
