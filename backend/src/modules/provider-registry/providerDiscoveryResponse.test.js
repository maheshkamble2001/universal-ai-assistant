import test from "node:test";
import assert from "node:assert/strict";
import { parseProviderDiscoveryResponse } from "./providerDiscoveryResponse.js";

test("parses plain Provider discovery JSON", () => {
  const result = parseProviderDiscoveryResponse(JSON.stringify({ candidates: [{ name: "Gemini", versions: [] }] }));
  assert.equal(result.success, true);
  assert.equal(result.data.candidates[0].name, "Gemini");
});

test("parses JSON inside a Markdown code fence", () => {
  const result = parseProviderDiscoveryResponse('Here is the draft:\n```json\n{"candidates":[{"name":"Example"}]}\n```');
  assert.equal(result.success, true);
  assert.equal(result.data.candidates.length, 1);
});

test("extracts the first complete JSON object from explanatory text", () => {
  const result = parseProviderDiscoveryResponse('Draft follows: {"candidates":[{"name":"A","description":"brace } inside text"}]} End.');
  assert.equal(result.success, true);
  assert.equal(result.data.candidates[0].description, "brace } inside text");
});

test("rejects non-JSON and malformed JSON safely", () => {
  assert.equal(parseProviderDiscoveryResponse("I cannot produce JSON").success, false);
  assert.equal(parseProviderDiscoveryResponse('{"candidates": [}').success, false);
});

test("rejects invalid root, missing candidates, and invalid candidate items", () => {
  assert.equal(parseProviderDiscoveryResponse("[]").success, false);
  assert.equal(parseProviderDiscoveryResponse('{"providers":[]}').success, false);
  assert.equal(parseProviderDiscoveryResponse('{"candidates":[null]}').success, false);
});

test("rejects oversized responses and more than 30 candidates", () => {
  assert.equal(parseProviderDiscoveryResponse("x".repeat(20001)).success, false);
  assert.equal(parseProviderDiscoveryResponse(JSON.stringify({ candidates: Array.from({ length: 31 }, () => ({})) })).success, false);
});
