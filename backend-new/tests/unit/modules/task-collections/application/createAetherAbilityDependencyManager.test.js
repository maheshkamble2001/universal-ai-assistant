import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityDependencyManager } from "../../../../../src/modules/task-collections/application/createAetherAbilityDependencyManager.js";

test("orders selected abilities so dependencies execute first", () => {
  const manager = createAetherAbilityDependencyManager();
  const result = manager.plan({ selectedAbilities: [
    { id: 15, name: "Decision", dependsOn: [13], dependencyMode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY" },
    { id: 13, name: "Problem Solving", dependsOn: [], dependencyMode: "NONE" },
    { id: 17, name: "Progress", dependsOn: [16], dependencyMode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY" },
    { id: 16, name: "Planning", dependsOn: [], dependencyMode: "NONE" },
  ] });
  assert.deepEqual(result.executionOrder, [13, 15, 16, 17]);
});

test("detects dependency cycles", () => {
  const manager = createAetherAbilityDependencyManager();
  assert.throws(
    () => manager.plan({ selectedAbilities: [
      { id: 13, dependsOn: [15] },
      { id: 15, dependsOn: [13] },
    ] }),
    error => error.code === "AETHER_ABILITY_DEPENDENCY_CYCLE",
  );
});

test("only required dependencies block a dependent ability after failure", () => {
  const manager = createAetherAbilityDependencyManager();
  const outcomes = [{ id: 13, status: "FAILED" }];
  assert.equal(manager.canExecute({ id: 15, dependsOn: [13], dependencyMode: "OPTIONAL_CONTEXT_FROM_PREVIOUS_ABILITY" }, outcomes), true);
  assert.equal(manager.canExecute({ id: 15, dependsOn: [13], dependencyMode: "REQUIRED" }, outcomes), false);
  assert.equal(manager.canExecute({ id: 15, dependsOn: [13], dependencyMode: "REQUIRED" }, [{ id: 13, status: "COMPLETED" }]), true);
});

test("rejects duplicate selected ability IDs", () => {
  const manager = createAetherAbilityDependencyManager();
  assert.throws(
    () => manager.plan({ selectedAbilities: [{ id: 13 }, { id: 13 }] }),
    error => error.code === "AETHER_ABILITY_DEPENDENCY_INPUT_INVALID",
  );
});
