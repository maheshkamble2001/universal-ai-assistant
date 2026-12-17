import test from "node:test";
import assert from "node:assert/strict";
import { resolveOutputTokenBudget, estimateInputTokensFromText } from "../../../../src/modules/ai/application/tokenBudgetPolicy.js";

test("allocates larger output budgets for code and project tasks", () => {
  assert.equal(resolveOutputTokenBudget({ prompt: "Build a complete web app", modelMaxOutputTokens: 128000 }).allocatedTokens, 32000);
});

test("allocates task-aware budgets for reasoning and general chat", () => {
  assert.equal(resolveOutputTokenBudget({ prompt: "Compare these two approaches", modelMaxOutputTokens: 128000 }).allocatedTokens, 16000);
  assert.equal(resolveOutputTokenBudget({ prompt: "Hi", modelMaxOutputTokens: 128000 }).allocatedTokens, 8000);
});

test("honors a valid explicit budget without exceeding model capability", () => {
  assert.equal(resolveOutputTokenBudget({ prompt: "Explain", requestedMaxOutputTokens: 12000, modelMaxOutputTokens: 128000 }).allocatedTokens, 12000);
  assert.throws(() => resolveOutputTokenBudget({ prompt: "Explain", requestedMaxOutputTokens: 13000, modelMaxOutputTokens: 12000 }), { code: "AI_TOKEN_BUDGET_EXCEEDS_MODEL_LIMIT" });
});

test("rejects invalid explicit budgets", () => {
  assert.throws(() => resolveOutputTokenBudget({ prompt: "Explain", requestedMaxOutputTokens: 10, modelMaxOutputTokens: 128000 }), { code: "AI_INVALID_TOKEN_BUDGET" });
});

test("estimates input tokens conservatively from text length", () => {
  assert.equal(estimateInputTokensFromText("12345678"), 2);
});
