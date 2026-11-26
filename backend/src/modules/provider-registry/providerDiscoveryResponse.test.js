import test from "node:test";
import assert from "node:assert/strict";
import { parseProviderDiscoveryResponse } from "./providerDiscoveryResponse.js";

test("parses a names-only Provider discovery list", () => {
  const result = parseProviderDiscoveryResponse(JSON.stringify({ candidates: ["Gemini", "OpenAI"] }));
  assert.equal(result.success, true);
  assert.deepEqual(result.data.candidates, [{ name: "Gemini" }, { name: "OpenAI" }]);
});

test("accepts candidate objects but discards all fields except Provider name", () => {
  const result = parseProviderDiscoveryResponse(JSON.stringify({
    candidates: [{ name: "Gemini", websiteUrl: "https://example.com", versions: [{ versionKey: "model-x" }] }],
  }));
  assert.equal(result.success, true);
  assert.deepEqual(result.data.candidates, [{ name: "Gemini" }]);
});

test("deduplicates names case-insensitively", () => {
  const result = parseProviderDiscoveryResponse(JSON.stringify({ candidates: ["Gemini", " gemini ", "OpenAI"] }));
  assert.equal(result.success, true);
  assert.deepEqual(result.data.candidates, [{ name: "Gemini" }, { name: "OpenAI" }]);
});

test("parses JSON inside a Markdown code fence", () => {
  const result = parseProviderDiscoveryResponse('Draft follows:\n```json\n{"candidates":["Example"]}\n```');
  assert.equal(result.success, true);
  assert.equal(result.data.candidates.length, 1);
});

test("rejects non-JSON and malformed JSON safely", () => {
  assert.equal(parseProviderDiscoveryResponse("I cannot produce JSON").success, false);
  assert.equal(parseProviderDiscoveryResponse('{"candidates": [}').success, false);
});

test("rejects invalid root, missing candidates, and invalid names", () => {
  assert.equal(parseProviderDiscoveryResponse("[]").success, false);
  assert.equal(parseProviderDiscoveryResponse('{"providers":[]}').success, false);
  assert.equal(parseProviderDiscoveryResponse('{"candidates":[null]}').success, false);
  assert.equal(parseProviderDiscoveryResponse('{"candidates":[""]}').success, false);
});

test("rejects oversized responses and more than 30 candidates", () => {
  assert.equal(parseProviderDiscoveryResponse("x".repeat(20001)).success, false);
  assert.equal(parseProviderDiscoveryResponse(JSON.stringify({ candidates: Array.from({ length: 31 }, (_, i) => "Provider " + i) })).success, false);
});
