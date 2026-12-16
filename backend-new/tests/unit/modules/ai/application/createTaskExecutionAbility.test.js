import test from "node:test";
import assert from "node:assert/strict";
import { createTaskExecutionAbility } from "../../../../../src/modules/ai/application/createTaskExecutionAbility.js";

const task = { id: 9, title: "Prepare report" };
const decomposition = { subtasks: [
  { id: "s1", dependsOn: [] },
  { id: "s2", dependsOn: [0] },
] };
const plan = {
  readiness: "READY", approvalRequired: false,
  steps: [
    { subtaskId: "s1", wave: 1, executionMode: "SEQUENTIAL" },
    { subtaskId: "s2", wave: 2, executionMode: "SEQUENTIAL" },
  ],
  waves: [["s1"], ["s2"]],
};
const resolution = { readiness: "READY" };
function setup({ executeStep = async ({ step }) => ({ output: step.subtaskId }), verifyStep = null } = {}) {
  const calls = [];
  const ability = createTaskExecutionAbility({
    executeStep: async input => { calls.push(input.step.subtaskId); return executeStep(input); },
    verifyStep,
  });
  return { ability, calls };
}
const run = (ability, overrides = {}) => ability.execute({ task, plan, resolution, decomposition, ...overrides });

test("executes dependency waves in order through the injected executor", async () => {
  const { ability, calls } = setup();
  const result = await run(ability);
  assert.deepEqual(calls, ["s1", "s2"]);
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(result.summary.succeeded, 2);
});
test("blocks execution when the plan is not ready", async () => {
  const { ability, calls } = setup();
  await assert.rejects(run(ability, { plan: { ...plan, readiness: "BLOCKED" } }), { code: "TASK_EXECUTION_PLAN_NOT_READY" });
  assert.deepEqual(calls, []);
});
test("blocks execution when resource resolution is incomplete", async () => {
  const { ability, calls } = setup();
  await assert.rejects(run(ability, { resolution: { readiness: "BLOCKED" } }), { code: "TASK_EXECUTION_RESOURCES_NOT_READY" });
  assert.deepEqual(calls, []);
});
test("requires an authorized approval for approval-gated plans", async () => {
  const { ability, calls } = setup();
  await assert.rejects(run(ability, { plan: { ...plan, approvalRequired: true } }), { code: "TASK_EXECUTION_APPROVAL_REQUIRED" });
  assert.deepEqual(calls, []);
});
test("accepts approval authorization before executing a gated plan", async () => {
  const { ability, calls } = setup();
  const result = await run(ability, { plan: { ...plan, approvalRequired: true }, approvalAuthorization: { status: "EXECUTION_AUTHORIZED" } });
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(calls.length, 2);
});
test("does not execute dependent steps when an earlier step fails", async () => {
  const { ability, calls } = setup({ executeStep: async ({ step }) => { if (step.subtaskId === "s1") throw Object.assign(new Error("tool failed"), { code: "TOOL_FAILED" }); return "done"; } });
  const result = await run(ability);
  assert.deepEqual(calls, ["s1"]);
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[1].status, "SKIPPED");
});
test("reports verification failure without claiming success", async () => {
  const { ability } = setup({ verifyStep: async () => ({ verified: false, status: "FAILED", details: "Acceptance criteria not met." }) });
  const result = await run(ability);
  assert.equal(result.results[0].status, "FAILED");
  assert.equal(result.results[0].code, "STEP_VERIFICATION_FAILED");
});
test("executes only explicitly parallel steps in the same wave concurrently", async () => {
  const parallelPlan = {
    readiness: "READY", approvalRequired: false,
    steps: [
      { subtaskId: "s1", wave: 1, executionMode: "PARALLEL" },
      { subtaskId: "s2", wave: 1, executionMode: "PARALLEL" },
    ],
    waves: [["s1", "s2"]],
  };
  const parallelDecomposition = { subtasks: [{ id: "s1", dependsOn: [] }, { id: "s2", dependsOn: [] }] };
  const { ability, calls } = setup();
  const result = await ability.execute({ task, plan: parallelPlan, resolution, decomposition: parallelDecomposition });
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(calls.sort(), ["s1", "s2"]);
});
test("rejects invalid wave mappings before invoking executor", async () => {
  const { ability, calls } = setup();
  await assert.rejects(run(ability, { plan: { ...plan, waves: [["s1"]] } }), { code: "TASK_EXECUTION_PLAN_INVALID" });
  assert.deepEqual(calls, []);
});
test("requires an executor and isolates progress callback errors", async () => {
  assert.throws(() => createTaskExecutionAbility(), /approved task step executor is required/);
  const { ability } = setup();
  const result = await run(ability, { onProgress: () => { throw new Error("progress unavailable"); } });
  assert.equal(result.executed, true);
});
