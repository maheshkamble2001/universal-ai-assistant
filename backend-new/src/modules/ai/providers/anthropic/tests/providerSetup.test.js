import test from "node:test";
import assert from "node:assert/strict";
import { createAnthropicClient, createAnthropicModelRegistry, resolveAnthropicCredentials } from "../utility.js";

test("anthropic credentials are detected without exposing the key", () => {
  const credentials = resolveAnthropicCredentials({ env: { ANTHROPIC_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "ANTHROPIC_API_KEY");
  assert.equal(JSON.stringify(credentials).includes("test-secret"), false);
});

test("anthropic catalogue exposes model setup metadata without making a network request", () => {
  const registry = createAnthropicModelRegistry({ env: {} });
  assert.ok(registry.list().length > 0);
  assert.ok(registry.list().every((model) => model.providerId === "anthropic" && model.modelId));
  assert.equal(registry.get("not-a-model"), null);
});

test("Claude Haiku 5.5 is registered with the official API model ID", () => {
  const registry = createAnthropicModelRegistry({ env: {} });
  const model = registry.get("claude-haiku-5-5");
  assert.equal(model.name, "Claude Haiku 5.5");
  assert.equal(model.modelId, "claude-haiku-5-5");
  assert.equal(model.maxOutputTokens, 128000);
  assert.equal(model.capability, "chat-completion");
  assert.deepEqual(model.modality, ["text", "image"]);
  assert.equal(typeof model.testConnection, "function");
  assert.equal(typeof model.generate, "function");
});

test("Claude Haiku 5.5 setup fails safely when API key is missing", async () => {
  const registry = createAnthropicModelRegistry({ env: {} });
  const model = registry.get("claude-haiku-5-5");
  await assert.rejects(() => model.generate({ messages: [{ role: "user", content: "ping" }] }), {
    code: "ANTHROPIC_API_KEY_MISSING",
  });
});


test("Anthropic Messages API sends system prompt, adaptive thinking and effort in the expected request shape", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), options, body: JSON.parse(options.body) };
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: "msg-test", content: [{ type: "text", text: "Hello from Haiku" }], usage: { input_tokens: 10, output_tokens: 5 } }),
    };
  };
  try {
    const client = createAnthropicClient({ apiKey: "unit-test-key" });
    const response = await client.generate({
      model: "claude-haiku-5-5",
      maxTokens: 1200,
      messages: [
        { role: "system", content: "System instruction A" },
        { role: "system", content: "System instruction B" },
        { role: "user", content: "Hi" },
      ],
      thinking: { type: "adaptive" },
      effort: "medium",
    });
    assert.equal(response.id, "msg-test");
    assert.equal(captured.url, "https://api.anthropic.com/v1/messages");
    assert.equal(captured.options.method, "POST");
    assert.equal(captured.options.headers["x-api-key"], "unit-test-key");
    assert.equal(captured.options.headers["anthropic-version"], "2026-10-21");
    assert.equal(captured.body.model, "claude-haiku-5-5");
    assert.equal(captured.body.max_tokens, 1200);
    assert.equal(captured.body.system, "System instruction A\nSystem instruction B");
    assert.deepEqual(captured.body.messages, [{ role: "user", content: "Hi" }]);
    assert.deepEqual(captured.body.thinking, { type: "adaptive" });
    assert.deepEqual(captured.body.output_config, { effort: "medium" });
    assert.ok(captured.options.signal instanceof AbortSignal);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("Anthropic token counting sends system, conversation, images and adaptive-thinking options", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), body: JSON.parse(options.body) };
    return { ok: true, status: 200, json: async () => ({ input_tokens: 1234 }) };
  };
  try {
    const client = createAnthropicClient({ apiKey: "unit-test-key" });
    const result = await client.countTokens({
      model: "claude-haiku-5-5",
      messages: [
        { role: "system", content: "System prompt" },
        { role: "user", content: [{ type: "text", text: "Describe this" }, { type: "image", source: { type: "base64", media_type: "image/png", data: "aGVsbG8=" } }] },
      ],
      thinking: { type: "adaptive" },
      effort: "medium",
    });
    assert.equal(result.input_tokens, 1234);
    assert.equal(captured.url, "https://api.anthropic.com/v1/messages/count_tokens");
    assert.equal(captured.body.model, "claude-haiku-5-5");
    assert.equal(captured.body.system, "System prompt");
    assert.equal(captured.body.messages.length, 1);
    assert.deepEqual(captured.body.thinking, { type: "adaptive" });
    assert.deepEqual(captured.body.output_config, { effort: "medium" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Anthropic client reports provider HTTP errors with their status code", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ error: { message: "Invalid API key" } }),
  });
  try {
    const client = createAnthropicClient({ apiKey: "invalid-test-key" });
    await assert.rejects(client.generate({
      model: "claude-haiku-5-5",
      messages: [{ role: "user", content: "Hi" }],
    }), (error) => error.status === 401 && error.message === "Invalid API key");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("Claude Haiku 5.5 connection probe confirms model availability from the Models API response", async () => {
  const registry = createAnthropicModelRegistry({
    env: {},
    client: { listModels: async () => ({ data: [{ id: "claude-haiku-5-5" }] }) },
  });
  const result = await registry.get("claude-haiku-5-5").testConnection();
  assert.equal(result.success, true);
  assert.equal(result.modelId, "claude-haiku-5-5");
  assert.equal(result.available, true);
});


test("Anthropic adapter picks up a rotated managed credential without restarting", async () => {
  const originalFetch = globalThis.fetch;
  const observedKeys = [];
  let currentKey = "managed-key-v1";
  globalThis.fetch = async (_url, options) => {
    observedKeys.push(options.headers["x-api-key"]);
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: "msg-rotation", content: [{ type: "text", text: "ok" }] }),
    };
  };
  const credentialResolver = {
    resolve: async () => ({ value: currentKey, source: "database" }),
  };
  try {
    const model = createAnthropicModelRegistry({ env: {}, credentialResolver }).get("claude-haiku-5-5");
    const input = { messages: [{ role: "user", content: "ping" }] };
    await model.generate(input);
    currentKey = "managed-key-v2";
    await model.generate(input);
    assert.deepEqual(observedKeys, ["managed-key-v1", "managed-key-v2"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Claude Haiku model registry attaches all task utilities to the matching model only", async () => {
  const { createAIProviderRegistry } = await import("../../../application/createAIProviderRegistry.js");
  const anthropicModels = createAnthropicModelRegistry({ env: {} });
  const registry = createAIProviderRegistry({
    providers: [{
      id: "anthropic",
      name: "Anthropic Claude",
      modelRegistry: anthropicModels,
      getCredentials: () => ({ configured: false }),
    }],
  });
  const haiku = registry.getModel("anthropic", "claude-haiku-5-5");
  assert.equal(haiku.taskUtilities.length, 66);
  assert.ok(haiku.taskUtilities.some((utility) => utility.id === "execution_blueprint" && utility.taskLevel === "complex"));
  assert.ok(haiku.taskUtilities.every((utility) => utility.id && utility.name && utility.instruction));
  assert.deepEqual(registry.getModel("anthropic", "claude-sonnet-4").taskUtilities, []);
});
