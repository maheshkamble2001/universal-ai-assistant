import test from "node:test";
import assert from "node:assert/strict";
import {
  createMainAIService,
  resolveMainAIConfig,
} from "../../../../../src/modules/ai/application/createMainAIService.js";

test("Main AI resolves the shared Gemini key and default model without exposing credentials in status", () => {
  const env = { GEMINI_API_KEY: "unit-test-secret" };
  const config = resolveMainAIConfig({ env });
  assert.equal(config.model, "gemini-3.8-flash");
  assert.equal(config.apiKeyConfigured, true);

  const service = createMainAIService({ env, GeminiClient: class {} });
  const status = service.getStatus();
  assert.equal(status.configured, true);
  assert.equal(status.model, "gemini-3.8-flash");
  assert.equal(JSON.stringify(status).includes("unit-test-secret"), false);
});

test("Main AI uses GEMINI_MODEL override and shared GOOGLE_API_KEY alias", () => {
  const config = resolveMainAIConfig({
    env: { GOOGLE_API_KEY: "shared-key", GEMINI_MODEL: "gemini-2.5-flash" },
  });
  assert.equal(config.model, "gemini-2.5-flash");
  assert.equal(config.apiKeyConfigured, true);
});

test("Main AI returns generated response using injected Gemini SDK", async () => {
  let request;
  class MockGeminiClient {
    constructor({ apiKey }) {
      assert.equal(apiKey, "test-key");
      this.models = {
        generateContent: async (args) => {
          request = args;
          return {
            text: "नमस्कार! मी तुमचा Main AI आहे.",
            usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 8, totalTokenCount: 18 },
          };
        },
      };
    }
  }

  const service = createMainAIService({
    env: { GEMINI_API_KEY: "test-key" },
    GeminiClient: MockGeminiClient,
  });
  const result = await service.generate({
    message: "नमस्कार",
    conversationMessages: [{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }],
    responseLanguage: "mr",
  });

  assert.equal(request.model, "gemini-3.8-flash");
  assert.equal(request.contents.length, 3);
  assert.equal(request.contents[1].role, "model");
  assert.match(request.config.systemInstruction, /Marathi/);
  assert.equal(result.provider, "Google Gemini");
  assert.equal(result.reply, "नमस्कार! मी तुमचा Main AI आहे.");
  assert.equal(result.usage.totalTokenCount, 18);
});

test("Main AI rejects missing key and invalid messages safely", async () => {
  const missingKeyService = createMainAIService({ env: {}, GeminiClient: class {} });
  await assert.rejects(
    missingKeyService.generate({ message: "Hello" }),
    (error) => error.code === "AI_PROVIDER_NOT_CONFIGURED" && error.statusCode === 503,
  );

  const configuredService = createMainAIService({
    env: { GEMINI_API_KEY: "test-key" },
    GeminiClient: class {},
  });
  await assert.rejects(
    configuredService.generate({ message: " " }),
    (error) => error.code === "AI_MESSAGE_REQUIRED" && error.statusCode === 400,
  );
});

test("Main AI normalizes provider quota, access, model and timeout errors", async (t) => {
  for (const [status, expectedCode] of [
    [401, "AI_PROVIDER_ACCESS_DENIED"],
    [404, "AI_MODEL_UNAVAILABLE"],
    [429, "AI_PROVIDER_RATE_LIMITED"],
    [503, "AI_PROVIDER_UNAVAILABLE"],
  ]) {
    await t.test(`HTTP ${status}`, async () => {
      class FailingGeminiClient {
        constructor() {
          this.models = { generateContent: async () => { throw Object.assign(new Error("provider failure"), { status }); } };
        }
      }
      const service = createMainAIService({
        env: { GEMINI_API_KEY: "test-key" },
        GeminiClient: FailingGeminiClient,
      });
      await assert.rejects(service.generate({ message: "Hello" }), (error) => error.code === expectedCode);
    });
  }
});
