import test from "node:test";
import assert from "node:assert/strict";
import { createAetherTaskExecutionPipelineService } from "../../../../../src/modules/task-collections/application/createAetherTaskExecutionPipelineService.js";

function fixture({ planReadiness = "READY", approvalRequired = false, resolutionReadiness = "READY", resourceRequestService = null } = {}) {
  const calls = [];
  const task = { id: 12, title: "Prepare report", description: "Research and write a report", priority: "HIGH", status: "TODO" };
  const abilities = {
    taskService: { async getIndependent(input) { calls.push(["task", input]); return task; } },
    taskUnderstandingAbility: { async understand(input) {
      calls.push(["understand", input]);
      return { understood: true, analysis: { taskSummary: "Prepare report", goal: "Deliver report", needsClarification: false }, userPreferences: input.userPreferences };
    } },
    taskAnalysisAbility: { async analyze(input) {
      calls.push(["analyze", input]);
      return { analysis: { summary: "Research and draft", requiredResources: ["research"], requiredTools: ["browser"], requiredUtilities: ["document"], executionStages: [] } };
    } },
    taskDecompositionAbility: { async decompose(input) {
      calls.push(["decompose", input]);
      return { decomposition: { subtasks: [{ id: "subtask-1", requiredResources: ["research"], requiredTools: ["browser"], requiredUtilities: ["document"] }] } };
    } },
    executionPlanningAbility: { async plan(input) {
      calls.push(["plan", input]);
      return { plan: { readiness: planReadiness, approvalRequired, approvalReason: "Review", steps: [] } };
    } },
    resourceResolutionAbility: { async resolve(input) {
      calls.push(["resolve", input]);
      return { readiness: resolutionReadiness, gaps: [], resourceRequests: resolutionReadiness === "BLOCKED" ? [{ capability: "web-search", resourceType: "TOOL" }] : [] };
    } },
    taskExecutionService: { async execute(input) {
      calls.push(["execute", input]);
      return { success: true, data: { executionId: 99 } };
    } },
  };
  if (resourceRequestService) abilities.resourceRequestService = resourceRequestService;\n  return { calls, service: createAetherTaskExecutionPipelineService(abilities) };
}

test("runs pre-execution abilities in order and delegates execution once", async () => {
  const { calls, service } = fixture();
  const progress = [];
  const result = await service.execute({
    taskId: 12, ownerUserId: 7, userPreferences: { outputFormat: "markdown" },
    additionalInstructions: "Use concise language", onProgress: update => progress.push(update),
  });
  assert.deepEqual(calls.map(item => item[0]), ["task", "understand", "analyze", "decompose", "plan", "resolve", "execute"]);
  assert.equal(calls.filter(item => item[0] === "execute").length, 1);
  const resolutionInput = calls.find(item => item[0] === "resolve")[1];
  assert.deepEqual(resolutionInput.analysis.requiredResourceCapabilities, ["research"]);
  assert.deepEqual(resolutionInput.analysis.requiredToolCapabilities, ["browser"]);
  assert.deepEqual(resolutionInput.analysis.requiredUtilityCapabilities, ["document"]);
  assert.equal(calls.find(item => item[0] === "execute")[1].taskId, 12);
  assert.equal(result.aetherPipeline.stages.planning, "READY");
  assert.equal(result.aetherPipeline.stages.verification, "NOT_INTEGRATED");
  assert.equal(progress.at(-1).progress, 100);
});

test("does not execute when planning requires approval", async () => {
  const { calls, service } = fixture({ planReadiness: "NEEDS_APPROVAL", approvalRequired: true });
  await assert.rejects(
    service.execute({ taskId: 12, ownerUserId: 7 }),
    error => error.code === "AETHER_EXECUTION_APPROVAL_REQUIRED" && error.statusCode === 409,
  );
  assert.equal(calls.some(item => item[0] === "resolve" || item[0] === "execute"), false);
});

test("does not execute when resource resolution is blocked", async () => {
  const { calls, service } = fixture({ resolutionReadiness: "BLOCKED" });
  await assert.rejects(
    service.execute({ taskId: 12, ownerUserId: 7 }),
    error => error.code === "AETHER_RESOURCE_RESOLUTION_BLOCKED" && error.statusCode === 409,
  );
  assert.equal(calls.some(item => item[0] === "execute"), false);
});

test("submits missing resource requests and still blocks execution", async () => {\n  const submissions = [];\n  const { calls, service } = fixture({ resolutionReadiness: "BLOCKED", resourceRequestService: { async submitMissing(input) { submissions.push(input); return { submitted: 1 }; } } });\n  await assert.rejects(\n    service.execute({ taskId: 12, ownerUserId: 7 }),\n    error => error.code === "AETHER_RESOURCE_RESOLUTION_BLOCKED" && error.resourceRequestSubmission.submitted === 1,\n  );\n  assert.equal(submissions.length, 1);\n  assert.equal(submissions[0].task.id, 12);\n  assert.equal(calls.some(item => item[0] === "execute"), false);\n});\n\ntest("returns clarification before analysis or execution", async () => {
  const { calls, service } = fixture();
  const understanding = {
    async understand() { return { analysis: { needsClarification: true, clarificationQuestion: "Which audience?" } }; },
  };
  const configured = createAetherTaskExecutionPipelineService({
    taskExecutionService: { async execute() { calls.push(["execute"]); } },
    taskService: { async getIndependent() { return { id: 12, title: "Report" }; } },
    taskUnderstandingAbility: understanding,
    taskAnalysisAbility: { async analyze() { calls.push(["analyze"]); } },
    taskDecompositionAbility: { async decompose() {} },
    executionPlanningAbility: { async plan() {} },
    resourceResolutionAbility: { async resolve() {} },
  });
  await assert.rejects(
    configured.execute({ taskId: 12, ownerUserId: 7 }),
    error => error.code === "TASK_EXECUTION_CLARIFICATION_REQUIRED" && error.clarificationQuestion === "Which audience?",
  );
  assert.equal(calls.some(item => item[0] === "analyze" || item[0] === "execute"), false);
});

test("rejects incomplete pipeline dependencies", () => {
  assert.throws(() => createAetherTaskExecutionPipelineService({}), /dependencies are required/);
});
