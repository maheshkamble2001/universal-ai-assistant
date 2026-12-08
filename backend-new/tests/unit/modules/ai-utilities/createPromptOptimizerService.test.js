import test from "node:test";
import assert from "node:assert/strict";
import { createPromptOptimizerService } from "../../../../src/modules/ai-utilities/application/createPromptOptimizerService.js";

test("creates a compact structured prompt without invoking an AI provider", () => {
  const service = createPromptOptimizerService();
  const result = service.optimize({
    task: "  Build a provider registry  ",
    context: "  Existing backend uses Sequelize.  ",
    constraints: ["Use Sequelize", "Use Sequelize", "Keep SQLite as fallback"],
    acceptanceCriteria: ["Add tests", "Add tests", "Preserve existing APIs"],
    outputFormat: "Implementation plan with files and tests",
    language: "English",
    maxOutputTokens: 600,
  });
  assert.match(result.prompt, /TASK\nBuild a provider registry/);
  assert.match(result.prompt, /Keep SQLite as fallback/);
  assert.equal(result.optimization.duplicateConstraintsRemoved, 1);
  assert.equal(result.optimization.duplicateAcceptanceCriteriaRemoved, 1);
  assert.equal(result.metrics.maxOutputTokens, 600);
  assert.equal(result.metrics.compressionApplied, true);
});

test("omits empty optional sections and uses concise response rules", () => {
  const result = createPromptOptimizerService().optimize({ task: "Summarize this file" });
  assert.doesNotMatch(result.prompt, /CONTEXT/);
  assert.doesNotMatch(result.prompt, /CONSTRAINTS/);
  assert.match(result.prompt, /Be direct and concise/);
});

test("rejects missing task, oversized content, and invalid token budgets", () => {
  const service = createPromptOptimizerService();
  assert.throws(() => service.optimize({ task: " " }), { code: "PROMPT_OPTIMIZER_INVALID_INPUT" });
  assert.throws(() => service.optimize({ task: "x".repeat(6001) }), { code: "PROMPT_OPTIMIZER_INPUT_TOO_LARGE" });
  assert.throws(() => service.optimize({ task: "test", maxOutputTokens: 20 }), { code: "PROMPT_OPTIMIZER_INVALID_TOKEN_BUDGET" });
  assert.throws(() => service.optimize({ task: "test", constraints: "not-an-array" }), { code: "PROMPT_OPTIMIZER_INVALID_INPUT" });
});
