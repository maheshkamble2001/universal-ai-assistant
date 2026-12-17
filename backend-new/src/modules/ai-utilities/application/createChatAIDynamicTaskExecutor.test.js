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
  let receivedInput;
  const fallbackExecutor = { execute: async () => ({ reply: "fallback" }) };
  const registry = {
    listModels: () => [
      { providerId: "premium", key: "expensive", capability: "chat-completion", configured: true, tier: "premium", status: "AVAILABLE" },
      { providerId: "economy", key: "cheap", capability: "chat-completion", configured: true, tier: "free", status: "AVAILABLE" },
    ],
    executeModel: async (providerId, key, input) => { calls.push(providerId + ":" + key); receivedInput = input; return { reply: "dynamic reply", provider: providerId, model: key, usage: { inputTokens: 4 } }; },
  };
  const telemetry = { getSummary: async () => ({ providers: [{ providerId: "economy", models: [{ modelKey: "cheap", requests: 10, failed: 8, rateLimited: 6, averageLatencyMs: 4000 }] }] }) };
  const executor = createChatAIDynamicTaskExecutor({ fallbackExecutor, registry, telemetry, enabled: true });
  const result = await executor.execute({ prompt: "hello" });
  assert.deepEqual(calls, ["premium:expensive"]);
  assert.equal(result.routing.mode, "chat-dynamic");
  assert.equal(result.reply, "dynamic reply");
  assert.equal(receivedInput.maxOutputTokens, 4000);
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


test("dynamic mode forwards the current user prompt and conversation history to the selected model", async () => {
  let received;
  const executor = createChatAIDynamicTaskExecutor({
    fallbackExecutor: { execute: async () => ({ reply: "fallback" }) },
    registry: {
      listModels: () => [{
        providerId: "anthropic",
        key: "claude-haiku",
        modelId: "claude-haiku-5-5",
        capability: "chat-completion",
        configured: true,
        tier: "economy",
        status: "AVAILABLE",
      }],
      executeModel: async (_providerId, _key, input) => {
        received = input;
        return { reply: "dynamic response", provider: "Anthropic", model: "claude-haiku-5-5" };
      },
    },
    enabled: true,
  });

  const result = await executor.execute({
    prompt: "Please explain this JavaScript function.",
    conversationMessages: [
      { role: "user", content: "I am building an application." },
      { role: "assistant", content: "I can help with the application." },
    ],
    responseLanguage: "en",
  });

  assert.equal(result.reply, "dynamic response");
  assert.deepEqual(received.messages, [
    { role: "system", content: "Reply in English." },
    { role: "user", content: "I am building an application." },
    { role: "assistant", content: "I can help with the application." },
    { role: "user", content: "Please explain this JavaScript function." },
  ]);
});


test("selected AI Profile pins provider and model instead of ranking other providers", async () => {
  const calls = [];
  const executor = createChatAIDynamicTaskExecutor({
    fallbackExecutor: { execute: async () => ({ reply: "must not fallback" }) },
    registry: {
      listModels: () => [
        { providerId: "anthropic", key: "claude-haiku", capability: "chat-completion", tier: "premium", status: "AVAILABLE" },
        { providerId: "groq", key: "llama", capability: "chat-completion", tier: "free", status: "AVAILABLE" },
      ],
      executeModel: async (providerId, key) => { calls.push(providerId + ":" + key); return { reply: "profile reply" }; },
    },
    enabled: true,
  });
  const result = await executor.execute({
    prompt: "Hello",
    preferredProviderId: "anthropic",
    preferredModelKey: "claude-haiku",
  });
  assert.deepEqual(calls, ["anthropic:claude-haiku"]);
  assert.equal(result.reply, "profile reply");
});

test("selected AI Profile does not silently fall back when its provider is unavailable", async () => {
  const executor = createChatAIDynamicTaskExecutor({
    fallbackExecutor: { execute: async () => ({ reply: "incorrect fallback" }) },
    registry: { listModels: () => [], executeModel: async () => ({ reply: "unused" }) },
    enabled: true,
  });
  await assert.rejects(
    executor.execute({ prompt: "Hello", preferredProviderId: "anthropic", preferredModelKey: "claude-haiku" }),
    { code: "AI_PROFILE_MODEL_UNAVAILABLE", statusCode: 503 },
  );
});
