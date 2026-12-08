import test from "node:test";
import assert from "node:assert/strict";
import { createGoogleAIModelController } from "./createGoogleAIModelController.js";

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
}

function registryFor(setup) {
  return {
    list: () => [{ key: "demo", ready: true }],
    get: (key) => key === "demo" ? setup : null,
  };
}

test("list returns model metadata from registry", () => {
  const res = response();
  const controller = createGoogleAIModelController({ registry: registryFor({}) });
  controller.list({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data[0].key, "demo");
});

test("status returns 404 for unknown model", () => {
  const res = response();
  const controller = createGoogleAIModelController({ registry: registryFor(null) });
  controller.status({ params: { modelKey: "missing" } }, res);
  assert.equal(res.statusCode, 404);
});

test("generate forwards only supported request fields", async () => {
  let received;
  const res = response();
  const controller = createGoogleAIModelController({
    registry: registryFor({
      generateContent: async (input) => { received = input; return { text: "hello" }; },
    }),
  });
  await controller.generate({
    params: { modelKey: "demo" },
    body: { contents: "Hi", generationConfig: { maxOutputTokens: 10 }, unexpected: "ignored" },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(received, { contents: "Hi", generationConfig: { maxOutputTokens: 10 } });
});

test("test endpoint maps missing API key to safe 503", async () => {
  const res = response();
  const controller = createGoogleAIModelController({
    registry: registryFor({
      testConnection: async () => { throw Object.assign(new Error("API key missing"), { code: "GEMINI_API_KEY_MISSING" }); },
    }),
  });
  await controller.test({ params: { modelKey: "demo" }, requestId: "req-1" }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, "GEMINI_API_KEY_MISSING");
  assert.equal(res.body.requestId, "req-1");
});
