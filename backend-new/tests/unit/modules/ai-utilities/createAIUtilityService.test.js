import test from "node:test";
import assert from "node:assert/strict";
import { createAIUtilityService } from "../../../../src/modules/ai-utilities/application/createAIUtilityService.js";
import { AI_UTILITY_SCOPES, getAIUtilityCatalog } from "../../../../src/modules/ai-utilities/domain/utilityCatalog.js";

function createExecutor() {
  const calls = [];
  return {
    calls,
    execute: async (input) => {
      calls.push(input);
      return { reply: "Utility result", provider: "Test Provider", model: "test-model" };
    },
  };
}

test("exposes separate Admin and Chat utility catalogs", () => {
  const executor = createExecutor();
  const service = createAIUtilityService({ taskExecutor: executor });
  const admin = service.getCatalog(AI_UTILITY_SCOPES.ADMIN);
  const chat = service.getCatalog(AI_UTILITY_SCOPES.CHAT);
  assert.ok(admin.some((item) => item.key === "project-analysis"));
  assert.ok(admin.some((item) => item.key === "provider-model-planning"));
  assert.ok(chat.some((item) => item.key === "intent-understanding"));
  assert.ok(chat.some((item) => item.key === "answer-review"));
  assert.equal(admin.some((item) => chat.some((chatItem) => chatItem.key === item.key)), false);
  assert.equal(getAIUtilityCatalog(AI_UTILITY_SCOPES.ADMIN).length, 7);
  assert.equal(getAIUtilityCatalog(AI_UTILITY_SCOPES.CHAT).length, 6);
});

test("requires Master Admin for Admin utility execution", async () => {
  const service = createAIUtilityService({ taskExecutor: createExecutor() });
  await assert.rejects(
    service.execute({ scope: AI_UTILITY_SCOPES.ADMIN, utilityKey: "project-analysis", actor: { userId: 2 }, input: "Analyze project" }),
    (error) => error.code === "MASTER_ADMIN_REQUIRED" && error.statusCode === 403,
  );
});

test("accepts chat utility input up to the shared 120,000-character limit", async () => {
  const executor = createExecutor();
  const service = createAIUtilityService({ taskExecutor: executor });
  const input = "x".repeat(103_756);
  await service.execute({
    scope: AI_UTILITY_SCOPES.CHAT,
    utilityKey: "intent-understanding",
    actor: { userId: 2, roleId: 2 },
    input,
  });
  assert.equal(executor.calls.length, 1);
  assert.ok(executor.calls[0].prompt.includes(input));
});

test("allows authenticated users to use Chat utilities", async () => {
  const executor = createExecutor();
  const service = createAIUtilityService({ taskExecutor: executor });
  const result = await service.execute({
    scope: AI_UTILITY_SCOPES.CHAT,
    utilityKey: "intent-understanding",
    actor: { userId: 2, roleId: 2, isMasterAdmin: false },
    input: "Help me plan a feature",
    responseLanguage: "en",
  });
  assert.equal(result.result.reply, "Utility result");
  assert.equal(executor.calls.length, 1);
  assert.equal(executor.calls[0].utilityScope, AI_UTILITY_SCOPES.CHAT);
  assert.match(executor.calls[0].prompt, /Understand the user's intent and context silently/i);
  assert.match(executor.calls[0].prompt, /do not display an intent summary/i);
  assert.match(executor.calls[0].prompt, /For greetings such as Hi, Hello, or नमस्कार/i);
  assert.match(executor.calls[0].prompt, /Reveal analysis fields only when the user explicitly asks/i);
});

test("routes Admin tasks through the provider-independent task executor contract", async () => {
  const executor = createExecutor();
  const service = createAIUtilityService({ taskExecutor: executor });
  const result = await service.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "provider-model-planning",
    actor: { userId: 1, roleId: 1, isMasterAdmin: true },
    input: "Plan a provider registry",
    mode: "auto",
  });
  assert.equal(result.utility.scope, AI_UTILITY_SCOPES.ADMIN);
  assert.equal(executor.calls[0].taskType, "provider-model-planning");
  assert.equal(executor.calls[0].mode, "auto");
  assert.match(executor.calls[0].prompt, /Do not assume Gemini is the only provider/);
});

test("rejects invalid input, language, history, and empty executor results", async () => {
  const service = createAIUtilityService({ taskExecutor: { execute: async () => ({ reply: " " }) } });
  const actor = { userId: 1, roleId: 1, isMasterAdmin: true };
  await assert.rejects(service.execute({ scope: AI_UTILITY_SCOPES.ADMIN, utilityKey: "project-analysis", actor, input: "" }), { code: "AI_UTILITY_INVALID_INPUT" });
  await assert.rejects(service.execute({ scope: AI_UTILITY_SCOPES.ADMIN, utilityKey: "project-analysis", actor, input: "x", responseLanguage: "fr" }), { code: "AI_UTILITY_INVALID_LANGUAGE" });
  await assert.rejects(service.execute({ scope: AI_UTILITY_SCOPES.ADMIN, utilityKey: "project-analysis", actor, input: "x", conversationMessages: [{ role: "system", content: "x" }] }), { code: "AI_UTILITY_INVALID_HISTORY" });
  await assert.rejects(service.execute({ scope: AI_UTILITY_SCOPES.ADMIN, utilityKey: "project-analysis", actor, input: "x" }), { code: "AI_UTILITY_EMPTY_RESULT" });
});

test("keeps Chat utility execution on the default Main AI mode and rejects invalid Admin modes", async () => {
  const executor = createExecutor();
  const service = createAIUtilityService({ taskExecutor: executor });
  await service.execute({
    scope: AI_UTILITY_SCOPES.CHAT,
    utilityKey: "intent-understanding",
    actor: { userId: 2, roleId: 2 },
    input: "Understand this request",
    mode: "all",
  });
  assert.equal(executor.calls[0].mode, "main");
  await assert.rejects(service.execute({
    scope: AI_UTILITY_SCOPES.ADMIN,
    utilityKey: "project-analysis",
    actor: { userId: 1, roleId: 1, isMasterAdmin: true },
    input: "Analyze project",
    mode: "invalid",
  }), { code: "AI_UTILITY_INVALID_MODE", statusCode: 400 });
});

test("preserves dynamic routing metadata returned by a Chat-only executor", async () => {
  const service = createAIUtilityService({ taskExecutor: { execute: async () => ({
    reply: "Selected dynamically",
    provider: "Example",
    model: "example-chat",
    routing: { mode: "chat-dynamic", selectedProvider: "example" },
  }) } });
  const result = await service.execute({
    scope: AI_UTILITY_SCOPES.CHAT,
    utilityKey: "intent-understanding",
    actor: { userId: 2, roleId: 2 },
    input: "Understand this request",
  });
  assert.equal(result.result.routing.mode, "chat-dynamic");
  assert.equal(result.result.routing.selectedProvider, "example");
});


test("forwards chat generation progress callbacks to the task executor", async () => {
  const executor = createExecutor();
  const service = createAIUtilityService({ taskExecutor: executor });
  const onProgress = async () => {};
  await service.execute({
    scope: AI_UTILITY_SCOPES.CHAT,
    utilityKey: "intent-understanding",
    actor: { userId: 2, roleId: 2 },
    input: "Help me",
    onProgress,
  });
  assert.equal(executor.calls[0].onProgress, onProgress);
});
