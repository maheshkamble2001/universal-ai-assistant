import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityOutputQualityGate } from "../../../../../src/modules/task-collections/application/createAetherAbilityOutputQualityGate.js";

test("accepts a complete structured communication draft", () => {
  const gate = createAetherAbilityOutputQualityGate();
  const result = gate.evaluate({
    candidate: { id: 18 },
    output: { result: { draft: "Hello", keyPoints: [], alternatives: [] } },
  });
  assert.equal(result.status, "VALID");
  assert.equal(result.outputForwardable, true);
  assert.equal(result.qualityScore, 100);
});

test("rejects malformed decision output with fewer than two options", () => {
  const gate = createAetherAbilityOutputQualityGate();
  const result = gate.evaluate({
    candidate: { id: 15 },
    output: { evaluated: true, result: { decisionQuestion: "Choose", options: [{ title: "A" }] } },
  });
  assert.equal(result.status, "INVALID");
  assert.equal(result.outputForwardable, false);
  assert.equal(result.humanReviewRequired, true);
});

test("rejects research findings without source citations", () => {
  const gate = createAetherAbilityOutputQualityGate();
  const result = gate.evaluate({
    candidate: { id: 14 },
    output: { result: { researchQuestion: "Q", executiveSummary: "Summary", findings: [{ claim: "Claim", sourceIds: [] }] } },
  });
  assert.equal(result.status, "INVALID");
});

test("rejects empty and non-object ability outputs", () => {
  const gate = createAetherAbilityOutputQualityGate();
  assert.equal(gate.evaluate({ candidate: { id: 13 }, output: null }).status, "INVALID");
  assert.equal(gate.evaluate({ candidate: { id: 13 }, output: { result: {} } }).status, "INVALID");
});

test("rejects an invalid ability candidate", () => {
  const gate = createAetherAbilityOutputQualityGate();
  assert.throws(() => gate.evaluate({ candidate: { id: 99 }, output: {} }), error => error.code === "AETHER_ABILITY_OUTPUT_INVALID");
});
