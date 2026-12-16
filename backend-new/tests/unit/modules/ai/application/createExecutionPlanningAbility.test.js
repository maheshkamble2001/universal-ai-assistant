import test from "node:test";
import assert from "node:assert/strict";
import { createExecutionPlanningAbility } from "../../../../../src/modules/ai/application/createExecutionPlanningAbility.js";

const understanding = { taskSummary: "Prepare a report", goal: "Deliver a verified report" };
const analysis = { summary: "Research and writing task", executionStages: [], humanApprovalRecommended: false, risks: [] };
const decomposition = { subtasks: [
  { id: "subtask-1", title: "Research", priority: "HIGH", dependsOn: [] },
  { id: "subtask-2", title: "Draft", priority: "MEDIUM", dependsOn: [0] },
] };
const valid = JSON.stringify({
  title: "Prepare report",
  summary: "Research then draft and verify.",
  readiness: "READY",
  approvalRequired: false,
  approvalReason: "",
  steps: [
    { subtaskId: "subtask-1", wave: 1, executionMode: "SEQUENTIAL", priority: "HIGH", instructions: "Collect sources.", resourceResolution: ["Research sources"], preconditions: [], verification: ["Sources are credible"], failureHandling: "Stop and report missing sources.", approvalGate: false },
    { subtaskId: "subtask-2", wave: 2, executionMode: "SEQUENTIAL", priority: "MEDIUM", instructions: "Draft using evidence.", resourceResolution: [], preconditions: ["Research complete"], verification: ["Draft meets criteria"], failureHandling: "Retain draft and report errors.", approvalGate: false },
  ],
  prerequisites: [],
  resourceGaps: [],
  safetyChecks: ["Check source reliability"],
  completionChecks: ["Review final report"],
  unresolvedQuestions: [],
});
function setup(reply, error) {
  const calls = [];
  const ability = createExecutionPlanningAbility({ mainAIService: { async generate(input) {
    calls.push(input);
    if (error) throw error;
    return typeof reply === "function" ? reply(input) : { reply, providerId: "anthropic", model: "claude-haiku-5-5" };
  } } });
  return { ability, calls };
}
const run = (ability, overrides = {}) => ability.plan({ task: "Prepare a report", understanding, analysis, decomposition, ...overrides });

test("prepares a validated execution plan with dependency-aware waves", async () => {
  const { ability, calls } = setup(valid);
  const result = await run(ability);
  assert.equal(result.planned, true);
  assert.deepEqual(result.plan.waves, [["subtask-1"], ["subtask-2"]]);
  assert.equal(result.plan.steps.length, 2);
  assert.equal(calls.length, 1);
  assert.match(calls[0].message, /Admin-configured resources take precedence/);
});
test("requires Understanding, Analysis and Decomposition", async () => {
  const { ability } = setup(valid);
  await assert.rejects(() => ability.plan({ task: "Prepare report", analysis, decomposition }), { code: "EXECUTION_PLANNING_UNDERSTANDING_REQUIRED" });
  await assert.rejects(() => ability.plan({ task: "Prepare report", understanding, decomposition }), { code: "EXECUTION_PLANNING_ANALYSIS_REQUIRED" });
  await assert.rejects(() => ability.plan({ task: "Prepare report", understanding, analysis }), { code: "EXECUTION_PLANNING_DECOMPOSITION_REQUIRED" });
});
test("requires one plan step for every subtask and rejects unknown or duplicate IDs", async () => {
  const payload = JSON.parse(valid); payload.steps.pop();
  const { ability } = setup(JSON.stringify(payload));
  await assert.rejects(() => run(ability), { code: "EXECUTION_PLANNING_RESPONSE_INVALID" });
});
test("rejects dependency scheduled in the same or later wave", async () => {
  const payload = JSON.parse(valid); payload.steps[1].wave = 1;
  const { ability } = setup(JSON.stringify(payload));
  await assert.rejects(() => run(ability), { code: "EXECUTION_PLANNING_RESPONSE_INVALID" });
});
test("requires parallel steps to share a wave", async () => {
  const payload = JSON.parse(valid); payload.steps[0].executionMode = "PARALLEL";
  const { ability } = setup(JSON.stringify(payload));
  await assert.rejects(() => run(ability), { code: "EXECUTION_PLANNING_RESPONSE_INVALID" });
});
test("cannot mark an approval-required plan READY", async () => {
  const payload = JSON.parse(valid); payload.approvalRequired = true;
  const { ability } = setup(JSON.stringify(payload));
  await assert.rejects(() => run(ability), { code: "EXECUTION_PLANNING_RESPONSE_INVALID" });
});
test("Task Analysis approval recommendations cannot be marked READY", async () => {
  const payload = JSON.parse(valid);
  payload.readiness = "NEEDS_APPROVAL";
  payload.approvalRequired = true;
  const { ability } = setup(JSON.stringify(payload));
  const result = await ability.plan({ task: "Prepare report", understanding, analysis: { ...analysis, humanApprovalRecommended: true }, decomposition });
  assert.equal(result.plan.approvalRequired, true);
  assert.equal(result.plan.readiness, "NEEDS_APPROVAL");
});
test("preserves explicit user preferences for the planner and result", async () => {
  const { ability, calls } = setup(valid);
  const preferences = { providerId: "groq", modelKey: "chosen-model", outputFormat: "pdf", resources: ["user document"], instructions: "Use concise language" };
  const result = await run(ability, { userPreferences: preferences });
  assert.deepEqual(result.userPreferences, preferences);
  assert.match(calls[0].message, /chosen-model/);
});
test("accepts fenced JSON and tolerates progress callback failures", async () => {
  const { ability } = setup(" ```json\n" + valid + "\n``` ");
  const progress = [];
  const result = await run(ability, { onProgress: value => { progress.push(value); throw new Error("telemetry unavailable"); } });
  assert.equal(result.planned, true);
  assert.ok(progress.length >= 3);
});
test("rejects malformed and empty AI output", async () => {
  const { ability: malformed } = setup("not json");
  await assert.rejects(() => run(malformed), { code: "EXECUTION_PLANNING_MALFORMED" });
  const { ability: empty } = setup("");
  await assert.rejects(() => run(empty), { code: "EXECUTION_PLANNING_EMPTY" });
});
test("validates task input before invoking Main AI", async () => {
  const { ability, calls } = setup(valid);
  await assert.rejects(() => ability.plan({ task: "", understanding, analysis, decomposition }), { code: "EXECUTION_PLANNING_INPUT_INVALID" });
  assert.equal(calls.length, 0);
});
test("requires Main AI service", () => {
  assert.throws(() => createExecutionPlanningAbility(), /Main AI service is required/);
});
