import test from "node:test";
import assert from "node:assert/strict";
import { createPromptOptimizerService } from "../../../../src/modules/ai-utilities/application/createPromptOptimizerService.js";

test("uses Main AI to produce an exact compact prompt and applies a small output budget", async () => {
  let received;
  const service = createPromptOptimizerService({
    taskExecutor: { execute: async (args) => {
      received = args;
      return { reply: "Build a Sequelize provider registry. Preserve existing APIs; add unit tests.", provider: "Google Gemini", model: "gemini-3.8-flash", usage: { totalTokens: 42 } };
    } },
  });
  const result = await service.optimize({
    task: "  Build a provider registry  ",
    context: "  Existing backend uses Sequelize.  ",
    constraints: ["Use Sequelize", "Use Sequelize", "Keep SQLite as fallback"],
    acceptanceCriteria: ["Add tests", "Add tests", "Preserve existing APIs"],
    outputFormat: "Implementation plan with files and tests",
    language: "English",
    maxOutputTokens: 600,
  });
  assert.match(received.prompt, /Keep SQLite as fallback/);
  assert.equal(received.thinkingLevel, "low");
  assert.ok(received.maxOutputTokens <= 800);
  assert.match(result.prompt, /Build a Sequelize provider registry/);
  assert.equal(result.optimization.mode, "ai");
  assert.equal(result.optimization.provider, "Google Gemini");
  assert.equal(result.optimization.usage.totalTokens, 42);
  assert.equal(result.optimization.duplicateConstraintsRemoved, 1);
  assert.equal(result.optimization.duplicateAcceptanceCriteriaRemoved, 1);
  assert.equal(result.metrics.maxOutputTokens, 600);
});

test("falls back to local compiler when Main AI is unavailable", async () => {
  const service = createPromptOptimizerService({
    taskExecutor: { execute: async () => { throw Object.assign(new Error("offline"), { code: "AI_PROVIDER_UNAVAILABLE" }); } },
  });
  const result = await service.optimize({ task: "Summarize this file" });
  assert.match(result.prompt, /TASK\nSummarize this file/);
  assert.equal(result.optimization.mode, "local-fallback");
  assert.equal(result.optimization.fallbackReason, "AI_PROVIDER_UNAVAILABLE");
});

test("accepts task-aware output budgets above the legacy 4000-token limit", async () => {
  const result = await createPromptOptimizerService().optimize({
    task: "Prepare a detailed implementation plan",
    maxOutputTokens: 16000,
    useAI: false,
  });
  assert.equal(result.metrics.maxOutputTokens, 16000);
  assert.match(result.prompt, /Target a response of at most 16000 tokens/);
});

test("supports explicitly local optimization and omits empty sections", async () => {
  const result = await createPromptOptimizerService().optimize({ task: "Summarize this file", useAI: false });
  assert.doesNotMatch(result.prompt, /CONTEXT/);
  assert.doesNotMatch(result.prompt, /CONSTRAINTS/);
  assert.match(result.prompt, /Be concise/);
  assert.equal(result.optimization.mode, "local-fallback");
});

test("compactOnly mode normalizes a short task without adding boilerplate", async () => {
  const result = await createPromptOptimizerService().optimize({
    task: "  Say   hello  ",
    useAI: false,
    compactOnly: true,
  });
  assert.equal(result.prompt, "Say hello");
  assert.equal(result.optimization.mode, "local-fallback");
  assert.equal(result.metrics.estimatedInputTokens, 3);
});

test("rejects missing task, oversized content, invalid token budgets and invalid useAI", async () => {
  const service = createPromptOptimizerService();
  await assert.rejects(service.optimize({ task: " " }), { code: "PROMPT_OPTIMIZER_INVALID_INPUT" });
  await assert.rejects(service.optimize({ task: "x".repeat(20001) }), { code: "PROMPT_OPTIMIZER_INPUT_TOO_LARGE" });
  await assert.rejects(service.optimize({ task: "test", maxOutputTokens: 20 }), { code: "PROMPT_OPTIMIZER_INVALID_TOKEN_BUDGET" });
  await assert.rejects(service.optimize({ task: "test", constraints: "not-an-array" }), { code: "PROMPT_OPTIMIZER_INVALID_INPUT" });
  await assert.rejects(service.optimize({ task: "test", useAI: "yes" }), { code: "PROMPT_OPTIMIZER_INVALID_INPUT" });
});
