import test from "node:test";
import assert from "node:assert/strict";
import {
  createGroqModelRegistry,
  extractGroqText,
  normalizeGroqProviderError,
  resolveGroqCredentials,
} from "../utility.js";

test("Groq utilities resolve credentials without exposing the key", () => {
  const credentials = resolveGroqCredentials({ env: { GROQ_API_KEY: "test-secret" } });
  assert.equal(credentials.configured, true);
  assert.equal(credentials.credentialSource, "GROQ_API_KEY");
  assert.equal(JSON.stringify({ configured: credentials.configured, credentialSource: credentials.credentialSource }).includes("test-secret"), false);
});

test("Groq utility normalizes errors and OpenAI-compatible response text", () => {
  assert.equal(normalizeGroqProviderError({ status: 429 }).retryable, true);
  assert.equal(extractGroqText({ choices: [{ message: { content: "Groq reply" } }] }), "Groq reply");
});

test("Groq registry lists models and lazily requires credentials when creating setup", () => {
  const registry = createGroqModelRegistry({ env: {} });
  assert.equal(registry.list().length, 7);
  assert.throws(() => registry.get("gpt-oss-20b"), { code: "GROQ_API_KEY_MISSING" });
});

test("Groq registry reuses one injected client for every model setup", async () => {
  const client = { chat: { completions: { create: async () => ({ choices: [{ message: { content: "ok" } }] }) } } };
  const registry = createGroqModelRegistry({ client });
  const first = registry.get("gpt-oss-20b");
  const second = registry.get("gpt-oss-120b");
  assert.equal((await first.generateContent({ messages: [{ role: "user", content: "hi" }] })).choices[0].message.content, "ok");
  assert.equal((await second.generateContent({ messages: [{ role: "user", content: "hi" }] })).choices[0].message.content, "ok");
});


test("Groq registry resolves encrypted database credentials at first use", async () => {
  let receivedKey;
  class MockGroqClient {
    constructor({ apiKey }) {
      receivedKey = apiKey;
      this.chat = { completions: { create: async () => ({ choices: [{ message: { content: "db credential ok" } }] }) } };
    }
  }
  const registry = createGroqModelRegistry({
    env: {},
    GroqClient: MockGroqClient,
    credentialResolver: { resolve: async (slug, names) => {
      assert.equal(slug, "groq");
      assert.deepEqual(names, ["GROQ_API_KEY"]);
      return { value: "decrypted-db-key", source: "database" };
    } },
  });
  const setup = registry.get("gpt-oss-20b");
  const result = await setup.generateContent({ messages: [{ role: "user", content: "hello" }] });
  assert.equal(receivedKey, "decrypted-db-key");
  assert.equal(result.choices[0].message.content, "db credential ok");
});
