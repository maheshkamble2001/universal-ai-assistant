import test from "node:test";
import assert from "node:assert/strict";
import { createGroqModelSetup } from "../core/groqModelSetupFactory.js";
import { GROQ_MODEL_CATALOG } from "../catalog/model-catalog.js";

test("Groq catalogue has unique keys and model IDs", () => {
  assert.equal(new Set(GROQ_MODEL_CATALOG.map((item) => item.key)).size, GROQ_MODEL_CATALOG.length);
  assert.equal(new Set(GROQ_MODEL_CATALOG.map((item) => item.apiModelId)).size, GROQ_MODEL_CATALOG.length);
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

test("TTS requires text and voice", async () => {
  const setup = createGroqModelSetup("orpheus-v1-english", { client: {} });
  await assert.rejects(() => setup.generateSpeech({ input: "Hello" }), /input and voice/);
});

test("model status never claims ready before a successful probe", () => {
  const setup = createGroqModelSetup("gpt-oss-120b", { client: {} });
  assert.equal(setup.getStatus().ready, false);
  assert.equal(setup.getStatus().connectionVerified, false);
});
