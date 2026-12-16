import test from "node:test";
import assert from "node:assert/strict";
import { createHttpTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createHttpTaskResourceAdapter.js";

function response({ ok = true, contentType = "application/json", body = '{"ok":true}' } = {}) {
  return { ok, headers: { get: (name) => name.toLowerCase() === "content-type" ? contentType : null }, text: async () => body };
}

test("allows HTTPS JSON GET only for an explicitly allowlisted host", async () => {
  const calls = [];
  const adapter = createHttpTaskResourceAdapter({
    allowedHosts: ["api.example.com"],
    fetchImpl: async (...args) => { calls.push(args); return response(); },
  });
  const result = await adapter.execute({ operation: "GET_JSON", input: { url: "https://api.example.com/v1/status" } });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].method, "GET");
  assert.equal(calls[0][1].redirect, "error");
});

test("rejects non-allowlisted, private, non-HTTPS and credentialed URLs before fetch", async () => {
  let calls = 0;
  const adapter = createHttpTaskResourceAdapter({ allowedHosts: ["api.example.com"], fetchImpl: async () => { calls += 1; return response(); } });
  for (const url of [
    "https://not-allowed.example/v1",
    "http://api.example.com/v1",
    "https://127.0.0.1/private",
    "https://[::1]/private",
    "https://user:pass@api.example.com/private",
    "https://localhost/private",
  ]) {
    await assert.rejects(adapter.execute({ operation: "GET_JSON", input: { url } }));
  }
  assert.equal(calls, 0);
});

test("rejects unsupported methods and non-JSON or oversized responses", async () => {
  const adapter = createHttpTaskResourceAdapter({ allowedHosts: ["api.example.com"], fetchImpl: async () => response({ contentType: "text/plain" }) });
  await assert.rejects(adapter.execute({ operation: "POST_JSON", input: { url: "https://api.example.com/v1" } }), error => error.code === "RESOURCE_OPERATION_NOT_ALLOWED");
  await assert.rejects(adapter.execute({ operation: "GET_JSON", input: { url: "https://api.example.com/v1" } }), error => error.code === "API_RESPONSE_NOT_JSON");
  const large = createHttpTaskResourceAdapter({ allowedHosts: ["api.example.com"], fetchImpl: async () => response({ body: "x".repeat(100_001) }) });
  await assert.rejects(large.execute({ operation: "GET_JSON", input: { url: "https://api.example.com/v1" } }), error => error.code === "API_RESPONSE_TOO_LARGE");
});

test("rejects failed API responses and malformed JSON", async () => {
  const failed = createHttpTaskResourceAdapter({ allowedHosts: ["api.example.com"], fetchImpl: async () => response({ ok: false }) });
  await assert.rejects(failed.execute({ operation: "GET_JSON", input: { url: "https://api.example.com/v1" } }), error => error.code === "API_REQUEST_FAILED");
  const invalid = createHttpTaskResourceAdapter({ allowedHosts: ["api.example.com"], fetchImpl: async () => response({ body: "not-json" }) });
  await assert.rejects(invalid.execute({ operation: "GET_JSON", input: { url: "https://api.example.com/v1" } }), error => error.code === "API_RESPONSE_INVALID_JSON");
});
