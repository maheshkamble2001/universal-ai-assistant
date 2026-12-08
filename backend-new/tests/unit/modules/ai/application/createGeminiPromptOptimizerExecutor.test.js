import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiPromptOptimizerExecutor } from "../../../../../src/modules/ai/application/createGeminiPromptOptimizerExecutor.js";

test("uses its dedicated optimizer model and a low token/thinking budget", async () => {
  let request;
  const executor = createGeminiPromptOptimizerExecutor({
    env: { GEMINI_API_KEY: "optimizer-test-key", GEMINI_PROMPT_OPTIMIZER_MODEL: "gemini-3.5-flash-lite" },
    generateInteraction: async (args) => {
      request = args;
      return { text: "Compact task", usage: { totalTokens: 24 } };
    },
  });
  const result = await executor.execute({ prompt: "Rewrite this task", maxOutputTokens: 90, thinkingLevel: "low" });
  assert.equal(request.model, "gemini-3.5-flash-lite");
  assert.equal(request.apiKey, "optimizer-test-key");
  assert.equal(request.maxOutputTokens, 90);
  assert.equal(request.thinkingLevel, "low");
  assert.equal(result.reply, "Compact task");
  assert.equal(result.usage.totalTokens, 24);
});

test("fails safely when optimizer credentials are missing", async () => {
  const executor = createGeminiPromptOptimizerExecutor({ env: {} });
  await assert.rejects(executor.execute({ prompt: "Optimize" }), { code: "PROMPT_OPTIMIZER_PROVIDER_NOT_CONFIGURED" });
});
