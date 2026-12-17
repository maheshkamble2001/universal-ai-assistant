import test from "node:test";
import assert from "node:assert/strict";
import { createAetherOptionalAbilityExecutor } from "../../../../../src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js";

test("invokes only routed ready abilities and passes bounded task context", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({
    abilities: {
      13: { async solveProblem(input) { calls.push(["problem", input]); return { result: "options" }; } },
      18: { async compose(input) { calls.push(["communication", input]); return { result: "draft" }; } },
    },
  });
  const result = await executor.execute({
    routing: { selectedAbilities: [
      { id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" },
      { id: 14, name: "Research", status: "NEEDS_INPUT", missingInputs: ["sources"] },
      { id: 18, name: "Communication", status: "READY_TO_INVOKE" },
    ] },
    task: "Fix the issue and write an email update",
    context: "Customer reported a failure",
    responseLanguage: "mr",
  });
  assert.deepEqual(calls.map(call => call[0]), ["problem", "communication"]);
  assert.equal(calls[0][1].problem, "Fix the issue and write an email update");
  assert.equal(calls[1][1].purpose, "Fix the issue and write an email update");
  assert.equal(result.completed, 2);
  assert.equal(result.results[1].status, "NEEDS_INPUT");
  assert.equal(result.externalActionsPerformed, false);
  assert.equal(result.persisted, false);
});

test("passes per-ability structured inputs to research, decision and progress abilities", async () => {
  const calls = [];
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    14: { async investigate(input) { calls.push(["research", input]); return {}; } },
    15: { async evaluateDecision(input) { calls.push(["decision", input]); return {}; } },
    17: { async assessProgress(input) { calls.push(["progress", input]); return {}; } },
  } });
  const abilityInputs = {
    14: { sources: [{ id: "s1", text: "source" }] },
    15: { options: [{ title: "A" }, { title: "B" }] },
    17: { plan: { goal: "Goal", steps: [{ id: "s1", title: "Step" }] }, progress: [] },
  };
  const result = await executor.execute({
    routing: { selectedAbilities: [14, 15, 17].map(id => ({ id, name: String(id), status: "READY_TO_INVOKE" })) },
    abilityInputs, task: "Evaluate the work", responseLanguage: "en",
  });
  assert.equal(result.completed, 3);
  assert.equal(calls[0][1].question, "Evaluate the work");
  assert.equal(calls[0][1].sources.length, 1);
  assert.equal(calls[1][1].options.length, 2);
  assert.equal(calls[2][1].plan.goal, "Goal");
});

test("records an ability failure without claiming it completed", async () => {
  const executor = createAetherOptionalAbilityExecutor({ abilities: {
    13: { async solveProblem() { throw Object.assign(new Error("AI unavailable"), { code: "AI_UNAVAILABLE" }); } },
  } });
  const result = await executor.execute({
    routing: { selectedAbilities: [{ id: 13, name: "Problem Solving", status: "READY_TO_INVOKE" }] },
    task: "Solve this problem",
  });
  assert.equal(result.failed, 1);
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[0].errorCode, "AI_UNAVAILABLE");
});

test("rejects services that do not implement their ability contract", () => {
  assert.throws(() => createAetherOptionalAbilityExecutor({ abilities: { 18: {} } }), /does not implement compose/);
  assert.throws(() => createAetherOptionalAbilityExecutor({ abilities: { 10: {} } }), /between 11 and 20/);
});
