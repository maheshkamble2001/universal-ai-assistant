import test from "node:test";
import assert from "node:assert/strict";
import { createGroqModelSetup } from "../core/groqModelSetupFactory.js";
import { GROQ_MODEL_CATALOG, getGroqModelByKey } from "../catalog/model-catalog.js";

const BUDGET_MODEL_KEYS = [
  "gpt-oss-120b",
  "gpt-oss-20b",
  "gpt-oss-safeguard-20b",
  "whisper-large-v3",
  "whisper-large-v3-turbo",
  "llama-prompt-guard-2-22m",
  "llama-prompt-guard-2-86m",
];

test("Groq catalogue contains only the seven selected budget models", () => {
  assert.deepEqual(GROQ_MODEL_CATALOG.map((item) => item.key).sort(), [...BUDGET_MODEL_KEYS].sort());
  assert.equal(new Set(GROQ_MODEL_CATALOG.map((item) => item.key)).size, GROQ_MODEL_CATALOG.length);
  assert.equal(new Set(GROQ_MODEL_CATALOG.map((item) => item.apiModelId)).size, GROQ_MODEL_CATALOG.length);
});

test("models excluded from the budget are not discoverable in the catalogue", () => {
  for (const key of ["qwen-3-8-27b", "minimax-m2-7", "muse-spark-open", "orpheus-v1-english", "orpheus-arabic-saudi"]) {
    assert.equal(getGroqModelByKey(key), null);
  }
});

test("chat setup calls the selected Groq model", async () => {
  let request;
  const setup = createGroqModelSetup("gpt-oss-20b", {
    client: { chat: { completions: { create: async (value) => (request = value) } } },
  });
  await setup.generateContent({ messages: [{ role: "user", content: "hello" }] });
  assert.equal(request.model, "openai/gpt-oss-20b");
});

test("transcription model rejects chat generation", async () => {
  const setup = createGroqModelSetup("whisper-large-v3", { client: {} });
  await assert.rejects(() => setup.generateContent({ messages: [{ role: "user", content: "hello" }] }), /does not support/);
});

test("Whisper translation is exposed only by Large V3", async () => {
  let request;
  const setup = createGroqModelSetup("whisper-large-v3", {
    client: { audio: { translations: { create: async (value) => (request = value) } } },
  });
  await setup.translateAudio({ file: { name: "sample.wav" } });
  assert.equal(request.model, "whisper-large-v3");
  const turbo = createGroqModelSetup("whisper-large-v3-turbo", { client: {} });
  await assert.rejects(() => turbo.translateAudio({ file: {} }), /does not support/);
});

test("model status never claims ready before a successful probe", () => {
  const setup = createGroqModelSetup("gpt-oss-120b", { client: {} });
  assert.equal(setup.getStatus().ready, false);
  assert.equal(setup.getStatus().connectionVerified, false);
});

test("captures Groq rate-limit response headers without changing the SDK response shape", async () => {
  const observed = [];
  const data = { choices: [{ message: { content: "ok" } }] };
  const responseHeaders = { get: (name) => name === "x-ratelimit-remaining-tokens" ? "900" : null };
  const setup = createGroqModelSetup("gpt-oss-20b", {
    onRateLimitHeaders: async (headers, metadata) => observed.push({ headers, metadata }),
    client: { chat: { completions: { create: () => ({
      withResponse: async () => ({ data, response: { headers: responseHeaders } }),
    }) } } },
  });
  const result = await setup.generateContent({ messages: [{ role: "user", content: "hello" }] });
  assert.equal(result, data);
  assert.equal(observed.length, 1);
  assert.equal(observed[0].headers, responseHeaders);
  assert.equal(observed[0].metadata.modelKey, "gpt-oss-20b");
});

test("rate-limit telemetry failure does not fail Groq inference", async () => {
  const data = { choices: [{ message: { content: "still works" } }] };
  const setup = createGroqModelSetup("gpt-oss-20b", {
    onRateLimitHeaders: async () => { throw new Error("Redis down"); },
    client: { chat: { completions: { create: () => ({
      withResponse: async () => ({ data, response: { headers: { get: () => "1" } } }),
    }) } } },
  });
  assert.equal(await setup.generateContent({ messages: [{ role: "user", content: "hello" }] }), data);
});
