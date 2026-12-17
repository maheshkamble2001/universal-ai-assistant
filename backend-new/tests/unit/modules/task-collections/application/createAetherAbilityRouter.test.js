import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityRouter } from "../../../../../src/modules/task-collections/application/createAetherAbilityRouter.js";

test("routes a communication task to Ability 18 without invoking it", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 18] });
  const result = router.route({ task: "Write a professional email to the customer" });
  assert.equal(result.selectedAbilities.length, 1);
  assert.equal(result.selectedAbilities[0].id, 18);
  assert.equal(result.selectedAbilities[0].status, "READY_TO_INVOKE");
  assert.equal(result.executionPerformed, false);
});

test("marks selected but unconnected abilities instead of pretending they can run", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
  const result = router.route({ task: "Research current approaches and prepare a report" });
  assert.equal(result.selectedAbilities[0].id, 14);
  assert.equal(result.selectedAbilities[0].status, "NOT_CONNECTED");
});

test("requires structured inputs before a connected research or decision ability is ready", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [14, 15, 17, 19, 20] });
  const research = router.route({ task: "Research this topic" }).selectedAbilities[0];
  const decision = router.route({ task: "Help me decide which option to choose" }).selectedAbilities[0];
  const progress = router.route({ task: "Track my progress" }).selectedAbilities[0];
  assert.deepEqual(research.missingInputs, ["sources"]);
  assert.equal(research.status, "NEEDS_INPUT");
  assert.deepEqual(decision.missingInputs, ["options"]);
  assert.deepEqual(progress.missingInputs, ["plan", "progress"]);
});

test("routes multiple relevant abilities and accepts supplied required inputs", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [14, 18] });
  const result = router.route({
    task: "Research this topic and write an email summary",
    abilityInputs: { sources: [{ id: "s1", text: "Evidence" }] },
  });
  assert.deepEqual(result.selectedAbilities.map(item => item.id), [14, 18]);
  assert.equal(result.selectedAbilities[0].status, "READY_TO_INVOKE");
  assert.equal(result.selectedAbilities[1].status, "READY_TO_INVOKE");
});

test("rejects invalid router configuration and inputs", () => {
  assert.throws(() => createAetherAbilityRouter({ availableAbilityIds: [21] }), /ability IDs/);
  const router = createAetherAbilityRouter();
  assert.throws(() => router.route({ task: 12 }), error => error.code === "AETHER_ABILITY_ROUTING_INPUT_INVALID");
});

test("recognizes Marathi and Romanized Marathi task intent", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [18, 13, 15] });
  const communication = router.route({ task: "ग्राहकाला ईमेल लिहून दे" });
  const problem = router.route({ task: "ही समस्या सोडव" });
  const decision = router.route({ task: "मला योग्य निर्णय घेण्यासाठी मदत कर" });
  assert.equal(communication.selectedAbilities[0].id, 18);
  assert.equal(problem.selectedAbilities[0].id, 13);
  assert.equal(decision.selectedAbilities[0].id, 15);
});


test("exposes optional dependency links and deterministic execution order", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [13, 15, 16, 17] });
  const result = router.route({
    task: "Solve this problem, help me decide, plan the goal and track progress",
    abilityInputs: {
      15: { options: [{ title: "A" }, { title: "B" }] },
      17: { plan: { goal: "Goal", steps: [{ id: "s1" }] }, progress: [{ stepId: "s1", status: "DONE" }] },
    },
  });
  assert.deepEqual(result.executionOrder, [13, 15, 16, 17]);
  assert.deepEqual(result.dependencyPlan, [
    { abilityId: 15, dependsOn: [13], mode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY", required: false },
    { abilityId: 17, dependsOn: [16], mode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY", required: false },
  ]);
  assert.deepEqual(result.selectedAbilities[1].dependsOn, [13]);
  assert.deepEqual(result.selectedAbilities[3].dependsOn, [16]);
});

test("does not treat optional dependencies as a substitute for required structured inputs", () => {
  const router = createAetherAbilityRouter({ availableAbilityIds: [13, 15] });
  const result = router.route({ task: "Solve this problem and help me decide" });
  assert.equal(result.selectedAbilities[1].status, "NEEDS_INPUT");
  assert.deepEqual(result.selectedAbilities[1].missingInputs, ["options"]);
  assert.deepEqual(result.selectedAbilities[1].dependsOn, [13]);
});
