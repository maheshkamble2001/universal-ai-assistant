import test from "node:test";
import assert from "node:assert/strict";
import { parseProviderDiscoveryResponse, parseProviderVersionsResponse } from "./providerDiscoveryResponse.js";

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


test("parses AI model versions with availability and pricing metadata", () => {
  const result = parseProviderVersionsResponse(JSON.stringify({ versions: [
    { version: "model-a", name: "Model A", availability: "AVAILABLE", pricing: "FREE" },
    { version: "model-b", name: "Model B", availability: "UNKNOWN", pricing: "PAID" },
  ] }));
  assert.equal(result.success, true);
  assert.deepEqual(result.data.versions, [
    { versionKey: "model-a", displayName: "Model A", availabilityStatus: "AVAILABLE", pricingType: "FREE" },
    { versionKey: "model-b", displayName: "Model B", availabilityStatus: "UNKNOWN", pricingType: "PAID" },
  ]);
});

test("rejects invalid model version metadata and deduplicates version identifiers", () => {
  assert.equal(parseProviderVersionsResponse('{"versions":[{"version":"x","name":"X","availability":"ACTIVE","pricing":"FREE"}]}').success, false);
  const result = parseProviderVersionsResponse(JSON.stringify({ versions: [
    { version: "model-a", name: "Model A", availability: "AVAILABLE", pricing: "FREE" },
    { version: "MODEL-A", name: "Duplicate", availability: "UNKNOWN", pricing: "PAID" },
  ] }));
  assert.equal(result.success, true);
  assert.equal(result.data.versions.length, 1);
});
