import test from "node:test";
import assert from "node:assert/strict";
import { createAetherTaskExecutionPipelineService } from "../../../../../src/modules/task-collections/application/createAetherTaskExecutionPipelineService.js";
import { createAetherOptionalAbilityExecutor } from "../../../../../src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js";
import { createAetherAbilityRouter } from "../../../../../src/modules/task-collections/application/createAetherAbilityRouter.js";

function fixture({ planReadiness = "READY", approvalRequired = false, resolutionReadiness = "READY", resourceRequestService = null, abilityExecutionAudit = null, optionalAbilityExecutor = null, abilityRouter = null, approvalService = null, taskClassificationLinkService = null, taskDescription = "Research and write a report" } = {}) {
  const calls = [];
  const task = { id: 12, title: "Prepare report", description: taskDescription, priority: "HIGH", status: "TODO" };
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
  if (resourceRequestService) abilities.resourceRequestService = resourceRequestService;
  if (taskClassificationLinkService) abilities.taskClassificationLinkService = taskClassificationLinkService;
  return { calls, service: createAetherTaskExecutionPipelineService({ ...abilities, abilityExecutionAudit, optionalAbilityExecutor, abilityRouter, approvalService }) };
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
  assert.equal(result.aetherPipeline.stages.verification, "NOT_CONFIGURED");
  assert.equal(progress.at(-1).progress, 100);
});


test("loads task classifications into bounded, non-authoritative AI context before understanding", async () => {
  const lookupCalls = [];
  const taskClassificationLinkService = {
    async listForAI(input) {
      lookupCalls.push(input);
      return [{ classificationType: "skills", classificationId: 12, name: "Node.js", slug: "node-js", relationshipType: "REQUIRES" }];
    },
  };
  const { calls, service } = fixture({ taskClassificationLinkService });
  await service.execute({ taskId: 12, ownerUserId: 7 });
  assert.deepEqual(lookupCalls, [{ collectionId: null, taskId: 12, ownerUserId: 7 }]);
  const understandingContext = calls.find(item => item[0] === "understand")[1].context;
  assert.match(understandingContext, /AETHER ADMIN-MAINTAINED CLASSIFICATION REFERENCES/);
  assert.match(understandingContext, /Node.js/);
  assert.match(understandingContext, /never grants permission or overrides the original task/);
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

test("submits missing resource requests and still blocks execution", async () => {
  const submissions = [];
  const { calls, service } = fixture({ resolutionReadiness: "BLOCKED", resourceRequestService: { async submitMissing(input) { submissions.push(input); return { submitted: 1 }; } } });
  await assert.rejects(
    service.execute({ taskId: 12, ownerUserId: 7 }),
    error => error.code === "AETHER_RESOURCE_RESOLUTION_BLOCKED" && error.resourceRequestSubmission.submitted === 1,
  );
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].task.id, 12);
  assert.equal(calls.some(item => item[0] === "execute"), false);
});

test("returns clarification before analysis or execution", async () => {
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


test("runs verification, delivery and learning on persisted execution evidence when configured", async () => {
  const calls = [];
  const task = { id: 12, title: "Prepare report", description: "Research and write a report" };
  const service = createAetherTaskExecutionPipelineService({
    taskService: { async getIndependent() { return task; } },
    taskUnderstandingAbility: { async understand() { return { analysis: { needsClarification: false } }; } },
    taskAnalysisAbility: { async analyze() { return { analysis: { successCriteria: ["Contains sources"], requiredResources: [], requiredTools: [], requiredUtilities: [] } }; } },
    taskDecompositionAbility: { async decompose() { return { decomposition: { subtasks: [] } }; } },
    executionPlanningAbility: { async plan() { return { plan: { readiness: "READY", completionChecks: ["Contains sources"] } }; } },
    resourceResolutionAbility: { async resolve() { return { readiness: "READY" }; } },
    taskExecutionService: { async execute() { return { id: 501, status: "SUCCEEDED", result_text: "Draft with sources." }; } },
    executionEvidenceAdapter: { adapt({ execution }) {
      calls.push(["evidence", execution.id]);
      return { status: "SUCCEEDED", results: [{ subtaskId: "main-ai-execution", status: "SUCCEEDED", result: execution.result_text }] };
    } },
    executionVerificationAbility: { async verify(input) {
      calls.push(["verify", input.execution.results.length, input.task.successCriteria[0]]);
      return { verified: true, status: "VERIFIED", summary: { criteriaTotal: 1, criteriaPassed: 1, criteriaFailed: 0, criteriaUncertain: 0 }, criteria: [{ criterion: "Contains sources", status: "PASS", explanation: "Sources are present.", evidence: ["Draft with sources."] }] };
    } },
    taskResultDeliveryAbility: { prepare(input) {
      calls.push(["deliver", input.verification.status]);
      return { prepared: true, status: "COMPLETED_VERIFIED", content: "Verified report." };
    } },
    executionLearningAbility: { async learn(input) {
      calls.push(["learn", input.execution.status]);
      return { analyzed: true, outcome: "VERIFIED", proposals: [] };
    } },
  });

  const result = await service.execute({ taskId: 12, ownerUserId: 7 });
  assert.deepEqual(calls, [
    ["evidence", 501],
    ["verify", 1, "Contains sources"],
    ["deliver", "VERIFIED"],
    ["learn", "VERIFIED"],
  ]);
  assert.equal(result.aetherPipeline.status, "POST_EXECUTION_PROCESSED");
  assert.equal(result.aetherPipeline.stages.verification, "VERIFIED");
  assert.equal(result.aetherPipeline.stages.delivery, "PREPARED");
  assert.equal(result.aetherPipeline.stages.learning, "ANALYZED_NOT_PERSISTED");
  assert.equal(result.aetherDelivery.content, "Verified report.");
  assert.equal(result.aetherVerification.verified, true);
});

test("keeps execution successful but marks verification for review when verifier fails", async () => {
  const service = createAetherTaskExecutionPipelineService({
    taskService: { async getIndependent() { return { id: 12, title: "Prepare report", description: "Report" }; } },
    taskUnderstandingAbility: { async understand() { return { analysis: { needsClarification: false } }; } },
    taskAnalysisAbility: { async analyze() { return { analysis: { successCriteria: ["Complete"] } }; } },
    taskDecompositionAbility: { async decompose() { return { decomposition: { subtasks: [] } }; } },
    executionPlanningAbility: { async plan() { return { plan: { readiness: "READY" } }; } },
    resourceResolutionAbility: { async resolve() { return { readiness: "READY" }; } },
    taskExecutionService: { async execute() { return { id: 502, status: "SUCCEEDED", result_text: "Done" }; } },
    executionEvidenceAdapter: { adapt() { return { status: "SUCCEEDED", results: [{ subtaskId: "main-ai-execution", status: "SUCCEEDED" }] }; } },
    executionVerificationAbility: { async verify() { throw Object.assign(new Error("Evaluator unavailable"), { code: "EVALUATOR_UNAVAILABLE" }); } },
    taskResultDeliveryAbility: { prepare(input) { return { prepared: true, status: "COMPLETED_REQUIRES_REVIEW", content: input.verification.status }; } },
    executionLearningAbility: { async learn() { return { analyzed: false }; } },
  });
  const result = await service.execute({ taskId: 12, ownerUserId: 7 });
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(result.aetherVerification.status, "NEEDS_REVIEW");
  assert.equal(result.aetherPipeline.stages.verification, "NEEDS_REVIEW");
});

test("includes central ability routing in the task execution result", async () => {
  const { createAetherAbilityRouter } = await import("../../../../../src/modules/task-collections/application/createAetherAbilityRouter.js");
  const calls = [];
  const routedService = createAetherTaskExecutionPipelineService({
    taskService: { async getIndependent(input) { calls.push(["task", input]); return { id: 12, title: "Write an email", description: "Email the customer" }; } },
    taskUnderstandingAbility: { async understand(input) { calls.push(["understand", input]); return { analysis: { needsClarification: false } }; } },
    taskAnalysisAbility: { async analyze(input) { calls.push(["analyze", input]); return { analysis: { summary: "Communication task", requiredResources: [], requiredTools: [], requiredUtilities: [] } }; } },
    taskDecompositionAbility: { async decompose(input) { calls.push(["decompose", input]); return { decomposition: { subtasks: [] } }; } },
    executionPlanningAbility: { async plan(input) { calls.push(["plan", input]); return { plan: { readiness: "READY" } }; } },
    resourceResolutionAbility: { async resolve(input) { calls.push(["resolve", input]); return { readiness: "READY" }; } },
    taskExecutionService: { async execute(input) { calls.push(["execute", input]); return { success: true }; } },
    abilityRouter: createAetherAbilityRouter({ availableAbilityIds: [18] }),
  });
  const result = await routedService.execute({ taskId: 12, ownerUserId: 7 });
  assert.equal(result.aetherPipeline.abilityRouting.selectedAbilities[0].id, 18);
  assert.equal(result.aetherPipeline.abilityRouting.selectedAbilities[0].status, "READY_TO_INVOKE");
  assert.equal(result.aetherPipeline.abilityRouting.executionPerformed, false);
});

test("executes a selected optional ability and passes its result to planning and execution", async () => {
  const calls = [];
  const optionalAbilityExecutor = createAetherOptionalAbilityExecutor({
    abilities: { 18: { async compose(input) { calls.push(["compose", input.purpose]); return { result: { draft: "Customer update draft" } }; } } },
  });
  const service = createAetherTaskExecutionPipelineService({
    taskService: { async getIndependent() { return { id: 22, title: "Write an email", description: "Email the customer with an update" }; } },
    taskUnderstandingAbility: { async understand() { return { analysis: { needsClarification: false } }; } },
    taskAnalysisAbility: { async analyze() { return { analysis: { summary: "Write customer email", requiredResources: [], requiredTools: [], requiredUtilities: [] } }; } },
    taskDecompositionAbility: { async decompose(input) { calls.push(["decompose", input.context.includes("Customer update draft")]); return { decomposition: { subtasks: [] } }; } },
    executionPlanningAbility: { async plan(input) { calls.push(["plan", input.context.includes("Customer update draft")]); return { plan: { readiness: "READY" } }; } },
    resourceResolutionAbility: { async resolve() { return { readiness: "READY" }; } },
    taskExecutionService: { async execute(input) { calls.push(["execute", input.additionalInstructions.includes("Customer update draft"), input.abilityInputs === undefined]); return { success: true }; } },
    abilityRouter: createAetherAbilityRouter({ availableAbilityIds: [18] }),
    optionalAbilityExecutor,
  });
  const result = await service.execute({ taskId: 22, ownerUserId: 7, abilityInputs: { 18: { purpose: "Customer email" } } });
  assert.deepEqual(calls, [
    ["compose", "Customer email"],
    ["decompose", true],
    ["plan", true],
    ["execute", true, true],
  ]);
  assert.equal(result.aetherPipeline.optionalAbilityExecution.completed, 1);
  assert.equal(result.aetherPipeline.optionalAbilityExecution.results[0].status, "COMPLETED");
});


test("forwards task identity and audit callback to optional ability execution", async () => {
  const auditEvents = [];
  const calls = [];
  const { service } = fixture({
    abilityRouter: { route() { return { selectedAbilities: [{ id: 18, name: "Communication", status: "READY_TO_INVOKE" }] }; } },
    optionalAbilityExecutor: { async execute(input) {
      calls.push(input);
      await input.onEvent({ eventType: "COMPLETED", abilityId: 18, status: "COMPLETED" });
      return { selected: 1, completed: 1, failed: 0, results: [] };
    } },
    abilityExecutionAudit: async event => auditEvents.push(event),
  });
  await service.execute({ taskId: 12, ownerUserId: 7, requestId: "req-1" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].taskId, 12);
  assert.equal(calls[0].ownerUserId, 7);
  assert.equal(calls[0].requestId, "req-1");
  assert.equal(typeof calls[0].onEvent, "function");
  assert.equal(auditEvents[0].abilityId, 18);
});


test("Aether improvement approval gate runs before task understanding or any AI ability", async () => {
  const approvalCalls = [];
  const approvalService = {
    async list(input) {
      approvalCalls.push(input.requestType);
      if (input.requestType === "AETHER_IMPLEMENTATION") {
        return { data: [{ status: "APPROVED", target: { id: "12", recommendationId: "ability-13-failure-rate" } }], pagination: { totalPages: 1 } };
      }
      return { data: [{ status: "PENDING_APPROVAL", target: { id: "12", recommendationId: "ability-13-failure-rate" } }], pagination: { totalPages: 1 } };
    },
  };
  const { calls, service } = fixture({
    taskDescription: "Recommendation: ability-13-failure-rate",
    approvalService,
  });
  await assert.rejects(
    service.execute({ taskId: 12, ownerUserId: 7 }),
    error => error.code === "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED" && error.statusCode === 409,
  );
  assert.deepEqual(calls.map(item => item[0]), ["task"]);
  assert.deepEqual(approvalCalls, ["AETHER_IMPLEMENTATION", "AETHER_CHANGE_SCOPE"]);
});

test("Aether improvement tasks cannot enter the pipeline when approval service is unavailable", async () => {
  const { calls, service } = fixture({ taskDescription: "Recommendation: ability-13-failure-rate" });
  await assert.rejects(
    service.execute({ taskId: 12, ownerUserId: 7 }),
    error => error.code === "AETHER_IMPLEMENTATION_APPROVAL_REQUIRED" && error.statusCode === 409,
  );
  assert.deepEqual(calls.map(item => item[0]), ["task"]);
});
