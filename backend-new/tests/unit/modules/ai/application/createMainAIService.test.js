import test from "node:test";
import assert from "node:assert/strict";
import { createMainAIService, resolveMainAIConfig } from "../../../../../src/modules/ai/application/createMainAIService.js";

test("resolves shared Gemini key and defaults Main AI to Gemini 3.8 Flash without exposing secrets", () => {
  const env = { GEMINI_API_KEY: "unit-test-secret" };
  const config = resolveMainAIConfig({ env });
  assert.equal(config.model, "gemini-3.8-flash");
  assert.equal(config.apiKeyConfigured, true);
  const status = createMainAIService({ env }).getStatus();
  assert.equal(status.model, "gemini-3.8-flash");
  assert.equal(status.configured, true);
  assert.equal(JSON.stringify(status).includes("unit-test-secret"), false);
});

test("supports shared Google key alias and explicit model override", () => {
  const config = resolveMainAIConfig({ env: { GOOGLE_API_KEY: "shared-key", GEMINI_MODEL: "gemini-3.5-flash-lite" } });
  assert.equal(config.model, "gemini-3.5-flash-lite");
  assert.equal(config.apiKeyConfigured, true);
});

test("generates a chat response through the external Gemini Interactions adapter using the upgraded model", async () => {
  let request;
  const service = createMainAIService({
    env: { GEMINI_API_KEY: "test-key" },
    generateInteraction: async (args) => {
      request = args;
      return { text: "नमस्कार! मी तुमचा Main AI आहे.", interactionId: "interaction-1", usage: { totalTokens: 18 } };
    },
  });
  const result = await service.generate({
    message: "नमस्कार",
    conversationMessages: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }],
    responseLanguage: "mr",
  });
  assert.equal(request.model, "gemini-3.8-flash");
  assert.equal(request.apiKey, "test-key");\n  assert.equal(request.maxOutputTokens, 2048);\n  assert.equal(request.thinkingLevel, "low");
  assert.match(request.input, /Marathi/);
  assert.match(request.input, /Assistant: Hello/);
  assert.equal(request.input.includes("\\n"), false);
  assert.ok(request.input.includes("\n"));
  assert.match(request.input, /User: नमस्कार/);
  assert.equal(result.provider, "Google Gemini");
  assert.equal(result.model, "gemini-3.8-flash");
  assert.equal(result.reply, "नमस्कार! मी तुमचा Main AI आहे.");
  assert.equal(result.interactionId, "interaction-1");
  assert.equal(result.usage.totalTokens, 18);
});

test("passes an explicit output token budget and low thinking level to the provider", async () => {
  let request;
  const service = createMainAIService({
    env: { GEMINI_API_KEY: "test-key" },
    generateInteraction: async (args) => { request = args; return { text: "Short prompt" }; },
  });
  await service.generate({ message: "Optimize this prompt", maxOutputTokens: 180, thinkingLevel: "low" });
  assert.equal(request.maxOutputTokens, 180);
  assert.equal(request.thinkingLevel, "low");
});

test("rejects missing API key and invalid message", async () => {
  const noKey = createMainAIService({ env: {} });
  await assert.rejects(noKey.generate({ message: "Hello" }), (error) => error.code === "AI_PROVIDER_NOT_CONFIGURED" && error.statusCode === 503);
  const configured = createMainAIService({ env: { GEMINI_API_KEY: "test-key" } });
  await assert.rejects(configured.generate({ message: " " }), (error) => error.code === "AI_MESSAGE_REQUIRED" && error.statusCode === 400);
});

test("normalizes provider quota, access, model and outage errors", async (t) => {
  for (const [status, expectedCode] of [[401,"AI_PROVIDER_ACCESS_DENIED"],[404,"AI_MODEL_UNAVAILABLE"],[429,"AI_PROVIDER_RATE_LIMITED"],[503,"AI_PROVIDER_UNAVAILABLE"]]) {
    await t.test(`HTTP ${status}`, async () => {
      const service = createMainAIService({
        env: { GEMINI_API_KEY: "test-key" },
        generateInteraction: async () => { throw Object.assign(new Error("provider failure"), { status }); },
      });
      await assert.rejects(service.generate({ message: "Hello" }), (error) => error.code === expectedCode);
    });
  }
});

test("aborts timed-out Gemini requests and reports a stable timeout code", async () => {
  let receivedSignal;
  const service = createMainAIService({
    env: { GEMINI_API_KEY: "test-key" },
    timeoutMs: 10,
    generateInteraction: ({ signal }) => {
      receivedSignal = signal;
      return new Promise(() => {});
    },
  });
  await assert.rejects(service.generate({ message: "Hello" }), (error) => error.code === "AI_PROVIDER_TIMEOUT" && error.statusCode === 504);
  assert.equal(receivedSignal.aborted, true);
});
