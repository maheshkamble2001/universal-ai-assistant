import test from "node:test";
import assert from "node:assert/strict";
import { generateGoogleGeminiInteraction } from "../../../../../../external-setups/ai-providers/google-gemini/client/generateGoogleGeminiInteraction.js";

test("sends provider-side output token and low-thinking limits", async () => {
  let request;
  const result = await generateGoogleGeminiInteraction({
    apiKey: "test-key",
    model: "gemini-3.8-flash",
    input: "Rewrite this prompt concisely.",
    maxOutputTokens: 160,
    thinkingLevel: "low",
    fetchImpl: async (_url, options) => {
      request = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          status: "completed",
          id: "interaction-test",
          steps: [{ type: "model_output", content: [{ type: "text", text: "Optimized prompt" }] }],
          usage: { total_tokens: 45 },
        }),
      };
    },
  });
  assert.deepEqual(request.generation_config, { max_output_tokens: 160, thinking_level: "low" });
  assert.equal(result.text, "Optimized prompt");
  assert.equal(result.usage.total_tokens, 45);
});

test("omits generation config when no token budget is provided", async () => {
  let request;
  await generateGoogleGeminiInteraction({
    apiKey: "test-key",
    model: "gemini-3.8-flash",
    input: "Hello",
    fetchImpl: async (_url, options) => {
      request = JSON.parse(options.body);
      return { ok: true, json: async () => ({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: "Hi" }] }] }) };
    },
  });
  assert.equal("generation_config" in request, false);
});
