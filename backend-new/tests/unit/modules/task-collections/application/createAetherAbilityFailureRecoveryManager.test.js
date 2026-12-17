import test from "node:test";
import assert from "node:assert/strict";
import { createAetherAbilityFailureRecoveryManager } from "../../../../../src/modules/task-collections/application/createAetherAbilityFailureRecoveryManager.js";

test("retries known transient network/provider failures within the configured bound", () => {
  const manager = createAetherAbilityFailureRecoveryManager({ maxAttempts: 2 });
  const first = manager.decide({ error: { code: "ETIMEDOUT" }, attempt: 1 });
  const second = manager.decide({ error: { code: "ETIMEDOUT" }, attempt: 2 });
  assert.equal(first.retry, true);
  assert.equal(first.nextAttempt, 2);
  assert.equal(second.retry, false);
  assert.equal(second.humanReviewRequired, true);
});

test("does not retry quality, validation, authorization or rate-limit failures", () => {
  const manager = createAetherAbilityFailureRecoveryManager();
  for (const code of ["ABILITY_OUTPUT_QUALITY_REJECTED", "VALIDATION_ERROR", "UNAUTHORIZED", "FORBIDDEN", "RATE_LIMITED"]) {
    assert.equal(manager.decide({ error: { code }, attempt: 1 }).retry, false);
  }
});

test("does not retry when side effects may have occurred", () => {
  const manager = createAetherAbilityFailureRecoveryManager();
  const result = manager.decide({ error: { code: "ECONNRESET", sideEffectsPossible: true }, attempt: 1 });
  assert.equal(result.retry, false);
  assert.equal(result.category, "NON_RETRYABLE");
});

test("unknown errors are not retried automatically", () => {
  const manager = createAetherAbilityFailureRecoveryManager();
  const result = manager.decide({ error: { code: "SOME_UNCLASSIFIED_FAILURE" }, attempt: 1 });
  assert.equal(result.retry, false);
  assert.equal(result.category, "UNKNOWN_OR_PERMANENT");
});

test("rejects unsafe retry bounds", () => {
  assert.throws(() => createAetherAbilityFailureRecoveryManager({ maxAttempts: 0 }), /between 1 and 3/);
  assert.throws(() => createAetherAbilityFailureRecoveryManager({ maxAttempts: 4 }), /between 1 and 3/);
});
