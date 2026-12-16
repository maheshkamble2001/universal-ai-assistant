import assert from "node:assert/strict";
import test from "node:test";
import { createAIProviderOrchestrator } from "./aiProviderOrchestrator.js";

async function withGeminiEnvironment(values, run) {
  const previous = new Map();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try { await run(); } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function createDatabase(providers = []) {
  return {
    prepare(sql) {
      assert.match(sql, /FROM ai_providers/);
      return { all: () => providers };
    },
  };
}

function fakeGemini(generateContent) {
  return class FakeGeminiClient {
    constructor() { this.models = { generateContent }; }
  };
}

test("uses Gemini with the Aether human-development purpose when it succeeds", async () => {
  await withGeminiEnvironment({ GEMINI_API_KEY: "test-key", GEMINI_MODEL: "test-model" }, async () => {
    let capturedRequest;
    const generateAIResponse = createAIProviderOrchestrator({
      database: createDatabase(),
      GeminiClient: fakeGemini(async (request) => {
        capturedRequest = request;
        return { text: "Hello" };
      }),
    });
    const result = await generateAIResponse("hello");
    assert.equal(result.status, 200);
    assert.equal(result.body.data.reply, "Hello");
    assert.equal(result.body.data.provider, "Google Gemini");
    const systemInstruction = capturedRequest.config.systemInstruction.parts[0].text;
    assert.match(systemInstruction, /You are Aether, the AI assistant/);
    assert.match(systemInstruction, /मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास/);
    assert.match(systemInstruction, /Ask for the person's consent/);
  });
});

test("does not retry Gemini as a database provider after Gemini failure", async () => {
  await withGeminiEnvironment({ GEMINI_API_KEY: "test-key" }, async () => {
    const calls = [];
    const database = createDatabase([
      { id: 3, name: "Gemini", base_url: "https://generativelanguage.googleapis.com/v1beta/openai" },
      { id: 2, name: "Other provider", base_url: "https://api.example.test/v1" },
    ]);
    const generateAIResponse = createAIProviderOrchestrator({
      database,
      GeminiClient: fakeGemini(async () => { throw Object.assign(new Error("busy"), { status: 503 }); }),
      sendProviderMessage: async (provider) => {
        calls.push(provider.id);
        return { success: true, data: { provider: provider.name, reply: "Recovered" } };
      },
    });
    const result = await generateAIResponse("hello");
    assert.equal(result.status, 200);
    assert.deepEqual(calls, [2]);
    assert.equal(result.body.data.providerRecovery, true);
    assert.equal(result.body.data.providerFailures[0].status, 503);
  });
});

test("continues through distinct providers and uses internal fallback when all fail", async () => {
  await withGeminiEnvironment({ GEMINI_API_KEY: undefined }, async () => {
    const calls = [];
    const generateAIResponse = createAIProviderOrchestrator({
      database: createDatabase([
        { id: 3, name: "Provider C" },
        { id: 2, name: "Provider B" },
        { id: 1, name: "Provider A" },
        { id: 0, name: "Provider D" },
      ]),
      maxDatabaseProviderAttempts: 3,
      sendProviderMessage: async (provider) => {
        calls.push(provider.id);
        return { success: false, status: 503, message: "Unavailable" };
      },
    });
    const result = await generateAIResponse("5 + 7");
    assert.deepEqual(calls, [3, 2, 1]);
    assert.equal(result.status, 200);
    assert.equal(result.body.data.reply, "Answer: 12");
    assert.equal(result.body.data.fallbackMode, "INTERNAL_CALCULATOR");
    assert.equal(result.body.data.providerFailures.length, 3);
  });
});

test("uses transparent degraded mode when no provider or supported internal task exists", async () => {
  await withGeminiEnvironment({ GEMINI_API_KEY: undefined }, async () => {
    const result = await createAIProviderOrchestrator({ database: createDatabase() })("Explain a complex topic");
    assert.equal(result.status, 200);
    assert.equal(result.body.data.fallbackMode, "DEGRADED_TRANSPARENT");
    assert.match(result.body.data.reply, /no external AI provider/i);
  });
});

test("does not silently switch an explicitly selected profile to another external provider", async () => {
  await withGeminiEnvironment({ GEMINI_API_KEY: "test-key" }, async () => {
    let calls = 0;
    const result = await createAIProviderOrchestrator({
      database: createDatabase([{ id: 4, name: "Other" }]),
      sendProviderMessage: async () => { calls += 1; return { success: false, status: 503 }; },
      GeminiClient: fakeGemini(async () => ({ text: "must not run" })),
    })("2 + 2", { id: 7, provider_id: 4, model: "selected", provider_name: "Chosen" });
    assert.equal(calls, 1);
    assert.equal(result.body.data.reply, "Answer: 4");
    assert.equal(result.body.data.fallbackMode, "INTERNAL_CALCULATOR");
  });
});

test("returns fallback when Gemini and configured provider query both fail", async () => {
  await withGeminiEnvironment({ GEMINI_API_KEY: "test-key" }, async () => {
    const result = await createAIProviderOrchestrator({
      database: { prepare() { throw new Error("database unavailable"); } },
      GeminiClient: fakeGemini(async () => { throw Object.assign(new Error("busy"), { status: 503 }); }),
    })("hello");
    assert.equal(result.status, 200);
    assert.equal(result.body.data.fallbackMode, "INTERNAL_ASSISTANT");
  });
});
