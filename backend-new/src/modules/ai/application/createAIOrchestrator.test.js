import test from "node:test";
import assert from "node:assert/strict";
import { createAIOrchestrator } from "./createAIOrchestrator.js";

function createRegistry() {
  const calls = [];
  const providers = ["anthropic", "google-gemini", "groq"];
  const models = providers.map((providerId) => ({
    providerId,
    key: `${providerId}-chat`,
    modelId: `${providerId}-model`,
    capability: "chat-completion",
  }));
  return {
    calls,
    registry: {
      listProviders: () => providers.map((id) => ({ id })),
      listModels: () => models,
      executeModel: async (providerId, modelKey, input) => {
        calls.push({ providerId, modelKey, maxOutputTokens: input.maxOutputTokens, messages: input.messages });
        const isSynthesis = input.messages.some((item) => String(item.content || "").includes("Synthesize the following"));
        return {
          providerId,
          model: `${providerId}-model`,
          reply: isSynthesis ? "combined response" : `response from ${providerId}`,
          usage: { inputTokens: 10, outputTokens: Math.min(20, input.maxOutputTokens) },
        };
      },
    },
  };
}

const messages = [{ role: "user", content: "Hello Aether" }];

test("auto mode skips a provider with an open health circuit and uses the next provider", async () => {
  const { registry, calls } = createRegistry();
  const orchestrator = createAIOrchestrator({
    registry,
    resolveUnhealthyProviders: async (candidates) => {
      assert.deepEqual(candidates.map((item) => item.providerId), ["anthropic", "google-gemini", "groq"]);
      return ["anthropic"];
    },
  });

  const result = await orchestrator.execute({ mode: "auto", messages, maxOutputTokens: 512 });

  assert.equal(result.routing.selectedProvider, "google-gemini");
  assert.deepEqual(result.routing.healthSkippedProviders, ["anthropic"]);
  assert.deepEqual(calls.map((item) => item.providerId), ["google-gemini"]);
});

test("all mode shares one output token budget across providers and synthesis", async () => {
  const { registry, calls } = createRegistry();
  const orchestrator = createAIOrchestrator({ registry });

  const result = await orchestrator.execute({ mode: "all", messages, maxOutputTokens: 800 });

  assert.equal(result.routing.outputTokenBudget, 800);
  assert.deepEqual(result.routing.providerBudgets.map((item) => item.maxOutputTokens), [200, 200, 200]);
  assert.equal(result.routing.synthesisOutputTokenBudget, 200);
  assert.equal(result.routing.allocatedOutputTokens, 800);
  assert.equal(calls.length, 4);
  assert.deepEqual(calls.map((item) => item.maxOutputTokens), [200, 200, 200, 200]);
  assert.equal(result.routing.aggregation, "main-ai-synthesis");
});

test("all mode reduces provider fan-out when the shared token budget cannot fund every provider", async () => {
  const { registry, calls } = createRegistry();
  const orchestrator = createAIOrchestrator({ registry });

  const result = await orchestrator.execute({ mode: "all", messages, maxOutputTokens: 128 });

  assert.equal(result.routing.outputTokenBudget, 128);
  assert.equal(result.routing.allocatedOutputTokens, 128);
  assert.deepEqual(result.routing.providerBudgets.map((item) => item.providerId), ["anthropic", "google-gemini"]);
  assert.deepEqual(result.routing.budgetSkippedProviders, ["groq"]);
  assert.equal(result.routing.synthesisOutputTokenBudget, 0);
  assert.equal(result.routing.aggregation, "deterministic");
  assert.deepEqual(calls.map((item) => item.maxOutputTokens), [64, 64]);
});

test("health lookup failures fail open and do not disable provider routing", async () => {
  const { registry, calls } = createRegistry();
  const warnings = [];
  const orchestrator = createAIOrchestrator({
    registry,
    resolveUnhealthyProviders: async () => { throw new Error("health store unavailable"); },
    logger: { warn: (...args) => warnings.push(args) },
  });

  const result = await orchestrator.execute({ mode: "auto", messages, maxOutputTokens: 512 });

  assert.equal(result.routing.selectedProvider, "anthropic");
  assert.equal(calls[0].providerId, "anthropic");
  assert.equal(warnings[0][0], "ai.orchestrator.provider_health_unavailable");
});

test("all providers are rejected when health checks mark every candidate unhealthy", async () => {
  const { registry, calls } = createRegistry();
  const orchestrator = createAIOrchestrator({
    registry,
    resolveUnhealthyProviders: async () => ["anthropic", "google-gemini", "groq"],
  });

  await assert.rejects(
    orchestrator.execute({ mode: "auto", messages, maxOutputTokens: 512 }),
    (error) => error.code === "AI_NO_HEALTHY_PROVIDER" && error.statusCode === 503,
  );
  assert.equal(calls.length, 0);
});


test("all mode never allocates more output tokens than an individual model supports", async () => {
  const { registry, calls } = createRegistry();
  const originalListModels = registry.listModels;
  registry.listModels = () => originalListModels().map((model) => ({
    ...model,
    maxOutputTokens: model.providerId === "anthropic" ? 128 : model.providerId === "groq" ? 64 : 256,
  }));
  const orchestrator = createAIOrchestrator({ registry });

  const result = await orchestrator.execute({ mode: "all", messages, maxOutputTokens: 800 });

  const providerBudgets = result.routing.providerBudgets;
  assert.deepEqual(providerBudgets.map((item) => item.maxOutputTokens), [128, 224, 64]);
  assert.equal(result.routing.synthesisOutputTokenBudget, 128);
  assert.ok(result.routing.allocatedOutputTokens <= 800);
  assert.ok(calls.every((item) => item.maxOutputTokens <= (
    item.providerId === "anthropic" ? 128 : item.providerId === "groq" ? 64 : 256
  )));
});
