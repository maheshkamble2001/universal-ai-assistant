import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityInputResolver } from "../../../../../src/modules/task-collections/application/createAetherAbilityInputResolver.js";

test("aggregates missing inputs into one clarification without inventing values", () => {
  const resolver = createAetherAbilityInputResolver();
  const result = resolver.resolve({
    routing: { selectedAbilities: [
      { id: 14, name: "Research", status: "NEEDS_INPUT", missingInputs: ["sources"] },
      { id: 15, name: "Decision", status: "NEEDS_INPUT", missingInputs: ["options"] },
      { id: 17, name: "Progress", status: "NEEDS_INPUT", missingInputs: ["plan", "progress"] },
    ] },
  });
  assert.equal(result.clarificationRequired, true);
  assert.match(result.clarificationQuestion, /research sources with their evidence text/);
  assert.match(result.clarificationQuestion, /at least two decision options/);
  assert.match(result.clarificationQuestion, /actual progress updates/);
  assert.deepEqual(result.executionAllowedAbilityIds, []);
  assert.deepEqual(result.inferredInputs, []);
});

test("preserves supplied inputs and allows only abilities whose required inputs exist", () => {
  const resolver = createAetherAbilityInputResolver();
  const result = resolver.resolve({
    routing: { selectedAbilities: [
      { id: 14, name: "Research", status: "NEEDS_INPUT", missingInputs: ["sources"] },
      { id: 15, name: "Decision", status: "NEEDS_INPUT", missingInputs: ["options"] },
    ] },
    abilityInputs: {
      14: { sources: [{ id: "s1", text: "Primary evidence" }] },
      15: { options: [{ title: "A" }, { title: "B" }] },
    },
  });
  assert.deepEqual(result.executionAllowedAbilityIds, [14, 15]);
  assert.equal(result.clarificationRequired, false);
  assert.equal(result.selectedAbilities[0].status, "READY_TO_INVOKE");
});

test("does not allow prior ability context or disconnected services to satisfy missing inputs", () => {
  const resolver = createAetherAbilityInputResolver();
  const result = resolver.resolve({
    routing: { selectedAbilities: [
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE", missingInputs: [] },
      { id: 15, name: "Decision", status: "NEEDS_INPUT", missingInputs: ["options"], dependsOn: [13] },
      { id: 14, name: "Research", status: "NOT_CONNECTED", missingInputs: ["sources"] },
    ] },
    abilityInputs: {},
  });
  assert.equal(result.selectedAbilities[1].status, "NEEDS_INPUT");
  assert.equal(result.selectedAbilities[2].status, "NOT_CONNECTED");
  assert.deepEqual(result.executionAllowedAbilityIds, [13]);
  assert.deepEqual(result.unresolvedAbilityIds, [15]);
});

test("rejects malformed resolver input", () => {
  const resolver = createAetherAbilityInputResolver();
  assert.throws(() => resolver.resolve({ routing: null }), error => error.code === "AETHER_ABILITY_INPUT_RESOLUTION_INVALID");
});
