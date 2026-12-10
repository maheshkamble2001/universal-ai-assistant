import test from "node:test";
import assert from "node:assert/strict";
import { createAIOrchestrator } from "../../../../src/modules/ai/application/createAIOrchestrator.js";
import { createProviderUsageTrackedRegistry } from "../../../../src/modules/ai/application/createProviderUsageTrackedRegistry.js";
import { createMainAIService } from "../../../../src/modules/ai/application/createMainAIService.js";
import { createMainAITaskExecutor } from "../../../../src/modules/ai-utilities/application/createMainAITaskExecutor.js";
import { createAIUtilityService } from "../../../../src/modules/ai-utilities/application/createAIUtilityService.js";
import { AI_UTILITY_SCOPES } from "../../../../src/modules/ai-utilities/domain/utilityCatalog.js";

function createAdminUtility(registry, resolveEligibleModels) {
  const orchestrator = createAIOrchestrator({ registry, resolveEligibleModels });
  const mainAIService = createMainAIService({ env: {}, orchestrator });
  const taskExecutor = createMainAITaskExecutor({ mainAIService });
  return createAIUtilityService({ taskExecutor });
}

const admin = { userId: 1, roleId: 1, isMasterAdmin: true };

test("Admin AI Utility auto mode reaches runtime and falls back after provider failure", async () => {
  const calls = [];
  const registry = {
    listModels: () => [
      { providerId: "deepseek", key: "deepseek-chat", modelId: "deepseek-chat", capability: "coding", status: "CATALOGUED" },
      { providerId: "anthropic", key: "claude-haiku", modelId: "claude-haiku", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      if (providerId === "deepseek") throw Object.assign(new Error("quota exceeded"), { status: 429 });
      return { providerId, provider: "Anthropic", model: modelKey, reply: "Fallback answer", usage: null };
    },
  };
  const utility = createAdminUtility(registry, async () => [
    { providerId: "deepseek", modelKey: "deepseek-chat" },
    { providerId: "anthropic", modelKey: "claude-haiku" },
  ]);
  const result = await utility.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "project-analysis",
    actor: admin,
    input: "Debug this JavaScript function and explain the fix.",
    responseLanguage: "en",
    mode: "auto",
  });
  assert.deepEqual(calls.map((call) => call.providerId), ["deepseek", "anthropic"]);
  assert.equal(result.result.reply, "Fallback answer");
  assert.equal(result.result.routing.mode, "auto");
  assert.equal(result.result.routing.selectedProvider, "anthropic");
  assert.equal(result.result.routing.fallbackUsed, true);
  assert.equal(result.result.routing.failures[0].code, "RATE_LIMITED");
});

test("Admin AI Utility all mode fans out to eligible models and synthesizes via Main AI", async () => {
  const calls = [];
  const registry = {
    listModels: () => [
      { providerId: "anthropic", key: "claude-haiku", modelId: "claude-haiku", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "groq", key: "gpt-oss", modelId: "openai/gpt-oss", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "openai", key: "gpt-mini", modelId: "gpt-mini", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey, input) => {
      calls.push({ providerId, messageCount: input.messages.length });
      if (providerId === "anthropic" && input.messages.length > 2) {
        return { providerId, provider: "Anthropic", model: modelKey, reply: "Synthesized admin answer", usage: null };
      }
      return { providerId, provider: providerId, model: modelKey, reply: `Answer from ${providerId}`, usage: null };
    },
  };
  const utility = createAdminUtility(registry, async () => [
    { providerId: "anthropic", modelKey: "claude-haiku" },
    { providerId: "groq", modelKey: "gpt-oss" },
  ]);
  const result = await utility.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "project-analysis",
    actor: admin,
    input: "Analyze the architecture and compare the design trade-offs.",
    responseLanguage: "en",
    mode: "all",
  });
  assert.deepEqual(calls.map((call) => call.providerId), ["anthropic", "groq", "anthropic"]);
  assert.equal(result.result.reply, "Synthesized admin answer");
  assert.equal(result.result.routing.mode, "all");
  assert.equal(result.result.routing.aggregation, "main-ai-synthesis");
  assert.deepEqual(result.result.routing.providersUsed.map((item) => item.providerId), ["anthropic", "groq"]);
});

test("Admin AI Utility main mode remains pinned to Main AI without consulting auto eligibility", async () => {
  const calls = [];
  let eligibilityCalls = 0;
  const registry = {
    listModels: () => [
      { providerId: "anthropic", key: "claude-haiku", modelId: "claude-haiku", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "groq", key: "gpt-oss", modelId: "openai/gpt-oss", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey) => {
      calls.push({ providerId, modelKey });
      return { providerId, model: modelKey, reply: "Main answer" };
    },
  };
  const utility = createAdminUtility(registry, async () => {
    eligibilityCalls += 1;
    return [{ providerId: "groq", modelKey: "gpt-oss" }];
  });
  const result = await utility.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "project-analysis",
    actor: admin,
    input: "Review this project.",
    responseLanguage: "en",
    mode: "main",
  });
  assert.deepEqual(calls, [{ providerId: "anthropic", modelKey: "claude-haiku" }]);
  assert.equal(eligibilityCalls, 0);
  assert.equal(result.result.routing.mode, "main");
});


test("all-mode provider calls and Main AI synthesis are each recorded once in usage telemetry", async () => {
  const calls = [];
  const telemetryRecords = [];
  const runtimeRegistry = {
    listModels: () => [
      { providerId: "anthropic", key: "claude-haiku", modelId: "claude-haiku", capability: "chat-completion", status: "CATALOGUED" },
      { providerId: "groq", key: "gpt-oss", modelId: "openai/gpt-oss", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey, input) => {
      calls.push({ providerId, synthesis: input.messages.length > 2 });
      return {
        providerId,
        provider: providerId,
        model: modelKey,
        reply: providerId === "anthropic" && input.messages.length > 2
          ? "Synthesized response"
          : `Response from ${providerId}`,
        usage: { inputTokens: 4, outputTokens: 6 },
      };
    },
  };
  const trackedRegistry = createProviderUsageTrackedRegistry({
    registry: runtimeRegistry,
    telemetry: { record: async (entry) => telemetryRecords.push(entry) },
  });
  const utility = createAdminUtility(trackedRegistry, async () => [
    { providerId: "anthropic", modelKey: "claude-haiku" },
    { providerId: "groq", modelKey: "gpt-oss" },
  ]);
  const result = await utility.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "project-analysis",
    actor: admin,
    input: "Analyze the architecture and compare the design trade-offs.",
    responseLanguage: "en",
    mode: "all",
  });
  assert.equal(result.result.reply, "Synthesized response");
  assert.deepEqual(calls, [
    { providerId: "anthropic", synthesis: false },
    { providerId: "groq", synthesis: false },
    { providerId: "anthropic", synthesis: true },
  ]);
  assert.equal(telemetryRecords.length, 3);
  assert.deepEqual(telemetryRecords.map((entry) => entry.providerId), ["anthropic", "groq", "anthropic"]);
  assert.ok(telemetryRecords.every((entry) => entry.success === true));
  assert.ok(telemetryRecords.every((entry) => entry.usage.inputTokens === 4));
});


test("auto-mode fallback records the failed provider and successful fallback exactly once", async () => {
  const telemetryRecords = [];
  const runtimeRegistry = {
    listModels: () => [
      { providerId: "deepseek", key: "deepseek-chat", modelId: "deepseek-chat", capability: "coding", status: "CATALOGUED" },
      { providerId: "anthropic", key: "claude-haiku", modelId: "claude-haiku", capability: "chat-completion", status: "CATALOGUED" },
    ],
    executeModel: async (providerId, modelKey) => {
      if (providerId === "deepseek") {
        throw Object.assign(new Error("quota exceeded"), { status: 429 });
      }
      return {
        providerId,
        provider: "Anthropic",
        model: modelKey,
        reply: "Fallback answer",
        usage: { inputTokens: 8, outputTokens: 12 },
      };
    },
  };
  const trackedRegistry = createProviderUsageTrackedRegistry({
    registry: runtimeRegistry,
    telemetry: { record: async (entry) => telemetryRecords.push(entry) },
  });
  const utility = createAdminUtility(trackedRegistry, async () => [
    { providerId: "deepseek", modelKey: "deepseek-chat" },
    { providerId: "anthropic", modelKey: "claude-haiku" },
  ]);
  const result = await utility.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "project-analysis",
    actor: admin,
    input: "Debug this JavaScript function and explain the fix.",
    responseLanguage: "en",
    mode: "auto",
  });
  assert.equal(result.result.reply, "Fallback answer");
  assert.equal(telemetryRecords.length, 2);
  assert.deepEqual(telemetryRecords.map((entry) => ({
    providerId: entry.providerId,
    success: entry.success,
    statusCode: entry.statusCode ?? null,
  })), [
    { providerId: "deepseek", success: false, statusCode: 429 },
    { providerId: "anthropic", success: true, statusCode: null },
  ]);
  assert.deepEqual(telemetryRecords[1].usage, { inputTokens: 8, outputTokens: 12 });
});
