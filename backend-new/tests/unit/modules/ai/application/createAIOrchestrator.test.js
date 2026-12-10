import test from "node:test";
import assert from "node:assert/strict";
import { createAIOrchestrator } from "../../../../../src/modules/ai/application/createAIOrchestrator.js";

const models = [
  { providerId: "anthropic", key: "claude-haiku-5-5", modelId: "claude-haiku-5-5", capability: "chat-completion", status: "CONNECTION_TEST_REQUIRED" },
  { providerId: "google-gemini", key: "gemini-3-6-flash", modelId: "gemini-3.6-flash", capability: "generation", status: "ID_VERIFIED_ENDPOINT_TEST_REQUIRED" },
  { providerId: "groq", key: "gpt-oss-20b", modelId: "openai/gpt-oss-20b", capability: "chat-completion", status: "CATALOGUED" },
  { providerId: "deepseek", key: "deepseek-chat", modelId: "deepseek-chat", capability: "chat-completion", status: "CATALOGUED" },
  { providerId: "openai", key: "gpt-4.1-mini", modelId: "gpt-4.1-mini", capability: "chat-completion", status: "CATALOGUED" },
  { providerId: "nvidia-nim", key: "meta-llama-3.1-8b-instruct", modelId: "meta/llama-3.1-8b-instruct", capability: "chat-completion", status: "CATALOGUED" },
];

function createRegistry(handler) {
  return {
    listModels: () => models,
    executeModel: handler,
  };
}

const messages = [{ role: "user", content: "Please explain the project architecture." }];

test("main mode is pinned to Claude Haiku 5.5", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      return { providerId, provider: "Anthropic Claude", model: modelKey, reply: "Main response", usage: null };
    }),
  });
  const result = await orchestrator.execute({ messages, mode: "main" });
  assert.deepEqual(calls, [{ providerId: "anthropic", modelKey: "claude-haiku-5-5" }]);
  assert.equal(result.reply, "Main response");
  assert.equal(result.routing.selectedProvider, "anthropic");
  assert.equal(result.routing.fallbackUsed, false);
});

test("auto mode classifies coding tasks and falls back to the next provider", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey) => {
      calls.push(providerId);
      if (providerId === "deepseek") throw Object.assign(new Error("quota"), { status: 429 });
      return { providerId, provider: "Anthropic Claude", model: modelKey, reply: "Fallback response", usage: null };
    }),
  });
  const result = await orchestrator.execute({
    messages: [{ role: "user", content: "Debug this JavaScript function and fix the bug." }],
    mode: "auto",
  });
  assert.equal(result.routing.taskType, "coding");
  assert.deepEqual(calls, ["deepseek", "anthropic"]);
  assert.equal(result.routing.selectedProvider, "anthropic");
  assert.equal(result.routing.fallbackUsed, true);
  assert.equal(result.routing.failures[0].providerId, "deepseek");
  assert.equal(result.routing.failures[0].code, "RATE_LIMITED");
});

test("all mode executes one eligible model per provider and synthesizes successful responses", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey, input) => {
      calls.push({ providerId, count: input.messages.length });
      if (providerId === "openai") throw Object.assign(new Error("unavailable"), { status: 503 });
      return {
        providerId,
        provider: providerId,
        model: modelKey,
        reply: providerId === "anthropic" && input.messages.length > 1 ? "Combined answer" : `Answer from ${providerId}`,
        usage: null,
      };
    }),
  });
  const result = await orchestrator.execute({ messages, mode: "all" });
  assert.equal(calls.length, 7); // Six provider calls plus Claude synthesis.
  assert.equal(result.providerId, "all");
  assert.equal(result.reply, "Combined answer");
  assert.equal(result.routing.aggregation, "main-ai-synthesis");
  assert.equal(result.routing.providersUsed.length, 5);
  assert.equal(result.routing.failures[0].providerId, "openai");
});

test("all mode returns a controlled failure when every provider fails", async () => {
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async () => { throw Object.assign(new Error("offline"), { status: 503 }); }),
  });
  await assert.rejects(orchestrator.execute({ messages, mode: "all" }), (error) =>
    error.code === "AI_ALL_PROVIDERS_FAILED" && error.statusCode === 503 && error.failures.length === 6);
});

test("unsupported modes safely default to main mode", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey) => {
      calls.push(providerId);
      return { providerId, model: modelKey, reply: "ok" };
    }),
  });
  const result = await orchestrator.execute({ messages, mode: "untrusted-mode" });
  assert.equal(result.routing.mode, "main");
  assert.deepEqual(calls, ["anthropic"]);
});


test("auto and all modes only consider models returned by the activation policy", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey) => {
      calls.push(providerId);
      return { providerId, model: modelKey, reply: "Activated provider response" };
    }),
    resolveEligibleModels: async () => [{ providerId: "deepseek", modelKey: "deepseek-chat" }],
  });
  const result = await orchestrator.execute({
    messages: [{ role: "user", content: "Debug this JavaScript function." }],
    mode: "auto",
  });
  assert.deepEqual(calls, ["deepseek"]);
  assert.equal(result.routing.selectedProvider, "deepseek");
});

test("auto mode fails closed when no provider/model has been activated and tested", async () => {
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async () => ({ reply: "should not execute" })),
    resolveEligibleModels: async () => [],
  });
  await assert.rejects(orchestrator.execute({ messages, mode: "auto" }), (error) =>
    error.code === "AI_NO_ELIGIBLE_PROVIDER" && error.statusCode === 503);
});


test("auto mode selects a task-capable model and discovers providers added to the registry", async () => {
  const calls = [];
  const registry = {
    listProviders: () => [{ id: "new-provider" }],
    listModels: () => [
      { providerId: "new-provider", key: "general-model", modelId: "general-v1", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "new-provider", key: "reasoning-model", modelId: "reasoning-v1", capability: "reasoning", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      return { providerId, model: modelKey, reply: "Reasoned answer" };
    },
  };
  const orchestrator = createAIOrchestrator({ registry });
  const result = await orchestrator.execute({
    messages: [{ role: "user", content: "Analyze the architecture and explain why this design is preferable." }],
    mode: "auto",
  });
  assert.deepEqual(calls, [{ providerId: "new-provider", modelKey: "reasoning-model" }]);
  assert.equal(result.routing.selectedProvider, "new-provider");
  assert.equal(result.routing.selectedModelCapability, "reasoning");
});

test("main mode stays pinned to the configured main provider when other providers are registered", async () => {
  const calls = [];
  const registry = {
    listProviders: () => [{ id: "anthropic" }, { id: "new-provider" }],
    listModels: () => [
      { providerId: "anthropic", key: "main-chat", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "new-provider", key: "new-chat", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      return { providerId, model: modelKey, reply: "Main answer" };
    },
  };
  const orchestrator = createAIOrchestrator({ registry });
  await orchestrator.execute({ messages, mode: "main" });
  assert.deepEqual(calls, [{ providerId: "anthropic", modelKey: "main-chat" }]);
});


test("auto mode chooses an activated model before ranking task capabilities", async () => {
  const calls = [];
  const registry = {
    listProviders: () => [{ id: "anthropic" }],
    listModels: () => [
      { providerId: "anthropic", key: "preferred-reasoning", capability: "reasoning", status: "CATALOGUED" },
      { providerId: "anthropic", key: "tested-chat", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      return { providerId, model: modelKey, reply: "Eligible response" };
    },
  };
  const orchestrator = createAIOrchestrator({
    registry,
    resolveEligibleModels: async () => [{ providerId: "anthropic", modelKey: "tested-chat" }],
  });
  const result = await orchestrator.execute({
    messages: [{ role: "user", content: "Analyze the architecture and explain why." }],
    mode: "auto",
  });
  assert.deepEqual(calls, [{ providerId: "anthropic", modelKey: "tested-chat" }]);
  assert.equal(result.routing.selectedModelCapability, "chat-completion");
});


test("main mode does not silently fall back when the pinned Main AI provider fails", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId) => {
      calls.push(providerId);
      throw Object.assign(new Error("main provider unavailable"), { status: 503 });
    }),
  });
  await assert.rejects(orchestrator.execute({ messages, mode: "main" }), (error) =>
    error.code === "AI_MAIN_PROVIDER_FAILED" && error.statusCode === 503 && error.providerId === "anthropic");
  assert.deepEqual(calls, ["anthropic"]);
});

test("all mode only executes provider/model pairs allowed by managed activation policy", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      return { providerId, model: modelKey, reply: `Response from ${providerId}` };
    }),
    resolveEligibleModels: async () => [
      { providerId: "groq", modelKey: "gpt-oss-20b" },
      { providerId: "openai", modelKey: "gpt-4.1-mini" },
    ],
  });
  const result = await orchestrator.execute({ messages, mode: "all" });
  assert.deepEqual(calls, [
    { providerId: "openai", modelKey: "gpt-4.1-mini" },
    { providerId: "groq", modelKey: "gpt-oss-20b" },
  ]);
  assert.deepEqual(result.routing.providersUsed.map((item) => item.providerId), ["openai", "groq"]);
  assert.equal(result.routing.aggregation, "deterministic");
});

test("all mode fails closed when the managed activation policy returns no models", async () => {
  let calls = 0;
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async () => { calls += 1; return { reply: "must not run" }; }),
    resolveEligibleModels: async () => [],
  });
  await assert.rejects(orchestrator.execute({ messages, mode: "all" }), (error) =>
    error.code === "AI_NO_ELIGIBLE_PROVIDER" && error.statusCode === 503);
  assert.equal(calls, 0);
});


test("auto mode times out a stalled provider and safely falls back to the next eligible provider", async () => {
  const calls = [];
  const orchestrator = createAIOrchestrator({
    timeoutMs: 15,
    registry: createRegistry(async (providerId, modelKey, input) => {
      calls.push(providerId);
      if (providerId === "deepseek") {
        return new Promise((resolve, reject) => {
          input.signal.addEventListener("abort", () => {
            reject(Object.assign(new Error("request aborted after timeout"), { name: "AbortError" }));
          }, { once: true });
        });
      }
      return { providerId, model: modelKey, reply: "Recovered after timeout" };
    }),
    resolveEligibleModels: async () => [
      { providerId: "deepseek", modelKey: "deepseek-chat" },
      { providerId: "anthropic", modelKey: "claude-haiku-5-5" },
    ],
  });
  const result = await orchestrator.execute({
    messages: [{ role: "user", content: "Debug this JavaScript function." }],
    mode: "auto",
  });
  assert.deepEqual(calls, ["deepseek", "anthropic"]);
  assert.equal(result.reply, "Recovered after timeout");
  assert.equal(result.routing.fallbackUsed, true);
  assert.equal(result.routing.failures[0].providerId, "deepseek");
  assert.equal(result.routing.failures[0].code, "AI_PROVIDER_TIMEOUT");
});


test("all mode applies a timeout to each provider and keeps successful responses", async () => {
  const orchestrator = createAIOrchestrator({
    timeoutMs: 15,
    registry: createRegistry(async (providerId, modelKey, input) => {
      if (providerId === "deepseek") {
        return new Promise((resolve, reject) => {
          input.signal.addEventListener("abort", () => {
            reject(Object.assign(new Error("provider aborted"), { name: "AbortError" }));
          }, { once: true });
        });
      }
      return { providerId, model: modelKey, reply: `Answer from ${providerId}` };
    }),
  });
  const result = await orchestrator.execute({ messages, mode: "all" });
  assert.equal(result.providerId, "all");
  assert.ok(result.routing.providersUsed.some((item) => item.providerId === "anthropic"));
  assert.ok(result.routing.failures.some((item) => item.providerId === "deepseek" && item.code === "AI_PROVIDER_TIMEOUT"));
});

test("all mode records synthesis failure and returns deterministic successful responses", async () => {
  let mainCalls = 0;
  const orchestrator = createAIOrchestrator({
    registry: createRegistry(async (providerId, modelKey, input) => {
      if (providerId === "anthropic" && input.messages.length > 1) {
        mainCalls += 1;
        throw Object.assign(new Error("synthesis unavailable"), { status: 503 });
      }
      return { providerId, model: modelKey, reply: `Answer from ${providerId}` };
    }),
  });
  const result = await orchestrator.execute({ messages, mode: "all" });
  assert.equal(mainCalls, 1);
  assert.equal(result.routing.aggregation, "deterministic");
  assert.equal(result.routing.synthesisFailure.providerId, "anthropic");
  assert.equal(result.routing.synthesisFailure.code, "PROVIDER_UNAVAILABLE");
  assert.match(result.reply, /Answer from anthropic/);
  assert.match(result.reply, /Answer from deepseek/);
});
