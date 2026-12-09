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
