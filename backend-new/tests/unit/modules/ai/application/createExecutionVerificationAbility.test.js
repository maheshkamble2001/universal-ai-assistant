import test from "node:test";
import assert from "node:assert/strict";
import { createExecutionVerificationAbility } from "../../../../../src/modules/ai/application/createExecutionVerificationAbility.js";

const task = { id: 1, title: "Create report", description: "Prepare a report.", successCriteria: ["Includes summary", "Includes recommendations"] };
const plan = { completionChecks: ["Report is readable"] };
const execution = { results: [
  { subtaskId: "s1", status: "SUCCEEDED", result: { text: "Summary completed" } },
  { subtaskId: "s2", status: "SUCCEEDED", result: { text: "Recommendations completed" } },
] };
const passAll = async ({ criteria }) => ({ criteria: criteria.map(item => ({ id: item.id, status: "PASS", explanation: "Evidence supports this criterion.", evidence: ["Execution output inspected."] })) });
function setup(evaluateCriteria = passAll) {
  const calls = [];
  const ability = createExecutionVerificationAbility({
    evaluateCriteria: async input => { calls.push(input); return evaluateCriteria(input); },
  });
  return { ability, calls };
}
const run = (ability, overrides = {}) => ability.verify({ task, plan, execution, ...overrides });

test("verifies only when every criterion passes and every execution step succeeded", async () => {
  const { ability, calls } = setup();
  const result = await run(ability);
  assert.equal(result.verified, true);
  assert.equal(result.status, "VERIFIED");
  assert.equal(result.summary.criteriaTotal, 3);
  assert.equal(calls.length, 1);
});
test("does not verify when any execution step failed", async () => {
  const { ability } = setup();
  const result = await run(ability, { execution: { results: [{ subtaskId: "s1", status: "FAILED", code: "TOOL_FAILED" }] } });
  assert.equal(result.verified, false);
  assert.equal(result.status, "FAILED");
  assert.equal(result.summary.executionStepsFailed, 1);
});
test("requires all acceptance criteria to pass", async () => {
  const { ability } = setup(async ({ criteria }) => ({ criteria: criteria.map((item, index) => ({ id: item.id, status: index ? "UNCERTAIN" : "PASS", explanation: "Checked." })) }));
  const result = await run(ability);
  assert.equal(result.verified, false);
  assert.equal(result.status, "NEEDS_REVIEW");
  assert.equal(result.summary.criteriaUncertain, 2);
});
test("reports criterion failure as failed verification", async () => {
  const { ability } = setup(async ({ criteria }) => ({ criteria: criteria.map(item => ({ id: item.id, status: "FAIL", explanation: "Not present." })) }));
  const result = await run(ability);
  assert.equal(result.status, "FAILED");
  assert.equal(result.summary.criteriaFailed, 3);
});
test("does not mark an evaluator outage as verified", async () => {
  const { ability } = setup(async () => { throw Object.assign(new Error("offline"), { code: "EVALUATOR_OFFLINE" }); });
  const result = await run(ability);
  assert.equal(result.verified, false);
  assert.equal(result.status, "NEEDS_REVIEW");
  assert.equal(result.evaluatorError, "EVALUATOR_OFFLINE");
});
test("rejects missing criteria and malformed execution data", async () => {
  const { ability } = setup();
  await assert.rejects(() => run(ability, { task: { title: "No criteria" }, plan: {} }), { code: "EXECUTION_VERIFICATION_CRITERIA_REQUIRED" });
  await assert.rejects(() => run(ability, { execution: { results: "invalid" } }), { code: "EXECUTION_VERIFICATION_INPUT_INVALID" });
});
test("rejects incomplete or duplicate evaluator criterion results", async () => {
  const { ability } = setup(async () => ({ criteria: [{ id: "criterion-1", status: "PASS" }] }));
  await assert.rejects(() => run(ability), { code: "EXECUTION_VERIFICATION_RESPONSE_INVALID" });
});
test("does not accept invalid execution statuses", async () => {
  const { ability } = setup();
  await assert.rejects(() => run(ability, { execution: { results: [{ subtaskId: "s1", status: "DONE" }] } }), { code: "EXECUTION_VERIFICATION_INPUT_INVALID" });
});
test("progress callback errors do not invalidate verification", async () => {
  const { ability } = setup();
  const result = await run(ability, { onProgress: () => { throw new Error("telemetry unavailable"); } });
  assert.equal(result.verified, true);
});
test("requires an injected evaluator", () => {
  assert.throws(() => createExecutionVerificationAbility(), /criteria evaluator is required/);
});
