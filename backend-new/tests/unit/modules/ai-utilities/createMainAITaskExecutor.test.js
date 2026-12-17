import test from "node:test";
import assert from "node:assert/strict";
import { createMainAITaskExecutor } from "../../../../src/modules/ai-utilities/application/createMainAITaskExecutor.js";

test("adapts utility tasks to Main AI and returns normalized provider metadata", async () => {
  let received;
  const executor = createMainAITaskExecutor({
    mainAIService: {
      generate: async (args) => {
        received = args;
        return { reply: "Done", provider: "Provider A", model: "model-a", usage: { totalTokens: 10 }, estimatedCost: { available: true, currency: "USD", estimatedCost: 0.001 }, routing: { mode: "auto", selectedProvider: "provider-a" } };
      },
    },
  });
  const result = await executor.execute({ prompt: "Analyze this", responseLanguage: "mr", maxOutputTokens: 300, thinkingLevel: "low", mode: "auto" });
  assert.equal(received.message, "Analyze this");
  assert.equal(received.responseLanguage, "mr");
  assert.equal(received.maxOutputTokens, 300);
  assert.equal(received.thinkingLevel, "low");
  assert.equal(received.mode, "auto");
  assert.deepEqual(result, {
    reply: "Done",
    provider: "Provider A",
    model: "model-a",
    usage: { totalTokens: 10 },
    estimatedCost: { available: true, currency: "USD", estimatedCost: 0.001 },
    routing: { mode: "auto", selectedProvider: "provider-a" },
  });
});


test("leaves the output token budget to the task-aware Main AI policy when none is supplied", async () => {
  let received;
  const executor = createMainAITaskExecutor({
    mainAIService: {
      generate: async (args) => { received = args; return { reply: "Complete response" }; },
    },
  });
  await executor.execute({ prompt: "Prepare a detailed report" });
  assert.equal(received.maxOutputTokens, undefined);
});
