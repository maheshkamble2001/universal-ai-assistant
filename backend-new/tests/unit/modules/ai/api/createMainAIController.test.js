import test from "node:test";
import assert from "node:assert/strict";
import { createMainAIController } from "../../../../../src/modules/ai/api/createMainAIController.js";

function responseRecorder() {
  return { statusCode: null, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test("returns Main AI status without secret fields", async () => {
  const controller = createMainAIController({ mainAIService: { getStatus: () => ({ provider: "Anthropic Claude", model: "claude-haiku-5-5", configured: true }), generate: async () => ({}) } });
  const res = responseRecorder();
  await controller.status({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.configured, true);
});

test("returns generated chat response", async () => {
  const controller = createMainAIController({ mainAIService: { getStatus: () => ({}), generate: async (input) => ({ provider: "Anthropic Claude", reply: `Echo: ${input.message}` }) } });
  const res = responseRecorder();
  await controller.chat({ body: { message: "Hello", responseLanguage: "en" }, requestId: "req-1" }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.reply, "Echo: Hello");
});

test("returns safe provider failure details", async () => {
  const controller = createMainAIController({ mainAIService: { getStatus: () => ({}), generate: async () => { throw Object.assign(new Error("Provider access denied."), { code: "AI_PROVIDER_ACCESS_DENIED", statusCode: 502 }); } } });
  const res = responseRecorder();
  await controller.chat({ body: { message: "Hello" }, requestId: "req-2" }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.code, "AI_PROVIDER_ACCESS_DENIED");
  assert.equal(res.body.requestId, "req-2");
});


test("forwards Main AI routing mode, output token budget, and thinking level", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { providerId: "deepseek", reply: "Routed response" }; },
    },
  });
  const res = responseRecorder();
  await controller.chat({ body: {
    message: "Debug this code",
    responseLanguage: "en",
    mode: "auto",
    maxOutputTokens: 900,
    thinkingLevel: "high",
  } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(received.mode, "auto");
  assert.equal(received.maxOutputTokens, 900);
  assert.equal(received.thinkingLevel, "high");
});


test("routes authenticated chat requests through Chat AI utility service when configured", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async () => { throw new Error("Legacy Main AI path should not be used."); },
    },
    chatAIUtilityService: {
      execute: async (input) => {
        received = input;
        return {
          utility: { key: "intent-understanding", scope: "CHAT" },
          result: { reply: "Dynamic Chat AI response", provider: "Anthropic Claude", model: "claude-haiku-5-5" },
        };
      },
    },
  });
  const res = responseRecorder();
  await controller.chat({
    auth: { userId: 42, roleId: 2 },
    body: {
      message: "Hello",
      responseLanguage: "mr",
      conversationMessages: [{ role: "user", content: "Previous context" }],
    },
  }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.reply, "Dynamic Chat AI response");
  assert.equal(received.utilityKey, "intent-understanding");
  assert.equal(received.actor.userId, 42);
  assert.equal(received.input, "Hello");
  assert.equal(received.responseLanguage, "mr");
  assert.deepEqual(received.conversationMessages, [{ role: "user", content: "Previous context" }]);
});


test("applies the authenticated AI Profile and persists the completed chat turn", async () => {
  let utilityInput;
  let persisted;
  const controller = createMainAIController({
    mainAIService: { getStatus: () => ({}), generate: async () => ({}) },
    chatAIUtilityService: {
      execute: async (input) => {
        utilityInput = input;
        return { result: { reply: "Profile response", provider: "Anthropic", model: "claude-haiku" } };
      },
    },
    chatDataService: {
      getProfile: async (userId, profileId) => ({
        id: profileId, provider_slug: "anthropic", model: "claude-haiku",
        system_instructions: "Be concise.",
      }),
      appendTurn: async (input) => { persisted = input; },
    },
  });
  const res = responseRecorder();
  await controller.chat({
    auth: { userId: 7, roleId: 2 },
    body: { message: "Hello", profileId: 4, conversationId: 9, conversationMessages: [] },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(utilityInput.profileInstructions, "Be concise.");
  assert.equal(utilityInput.preferredProviderId, "anthropic");
  assert.equal(utilityInput.preferredModelKey, "claude-haiku");
  assert.equal(persisted.userId, 7);
  assert.equal(persisted.conversationId, 9);
  assert.equal(persisted.assistant.reply, "Profile response");
});

test("extracts additional Markdown text and RTF documents without changing existing document handling", async () => {
  let received;
  const controller = createMainAIController({
    mainAIService: {
      getStatus: () => ({}),
      generate: async (input) => { received = input; return { reply: "Documents analyzed" }; },
    },
  });
  const markdown = Buffer.from("# Release Notes\\nNew input support").toString("base64");
  const rtf = Buffer.from(String.raw`{\\rtf1\\ansi Hello\\par World}`, "latin1").toString("base64");
  const res = responseRecorder();

  await controller.chat({
    body: {
      message: "Summarize these files",
      documents: [
        { fileName: "README.md", dataUrl: `data:text/plain;base64,${markdown}` },
        { fileName: "notes.rtf", dataUrl: `data:application/rtf;base64,${rtf}` },
      ],
    },
    requestId: "req-document-expansion",
  }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(received.documents.length, 2);
  assert.match(received.documents[0].text, /Release Notes/);
  assert.match(received.documents[1].text, /Hello\\s+World/);
});

