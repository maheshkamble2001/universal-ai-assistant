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
