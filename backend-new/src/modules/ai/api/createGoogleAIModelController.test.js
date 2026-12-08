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


test("Live handshake closes the temporary provider session", async () => {
  const calls = [];
  const res = response();
  const controller = createGoogleAIModelController({
    registry: registryFor({
      connectLive: async (options) => {
        assert.deepEqual(options.config, { responseModalities: ["AUDIO"] });
        return { close: async () => calls.push("closed") };
      },
    }),
  });
  await controller.liveHandshake({
    params: { modelKey: "demo" },
    body: { config: { responseModalities: ["AUDIO"] } },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls, ["closed"]);
  assert.equal(res.body.data.sessionClosed, true);
});

test("Lyria handshake uses the dedicated music session and closes it", async () => {
  const calls = [];
  const res = response();
  const controller = createGoogleAIModelController({
    registry: registryFor({
      connectMusic: async () => ({ close: async () => calls.push("music-closed") }),
    }),
  });
  await controller.musicHandshake({ params: { modelKey: "demo" }, body: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls, ["music-closed"]);
});

test("Live handshake maps missing SDK surface to a safe provider error", async () => {
  const res = response();
  const controller = createGoogleAIModelController({
    registry: registryFor({
      connectLive: async () => { throw Object.assign(new Error("SDK unsupported"), { code: "GOOGLE_AI_LIVE_SDK_UNSUPPORTED" }); },
    }),
  });
  await controller.liveHandshake({ params: { modelKey: "demo" }, body: {} }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.code, "GOOGLE_AI_LIVE_SDK_UNSUPPORTED");
});
