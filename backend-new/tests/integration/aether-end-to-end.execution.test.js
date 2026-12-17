import test from "node:test";
import assert from "node:assert/strict";
import { createAetherTaskExecutionPipelineService } from "../../src/modules/task-collections/application/createAetherTaskExecutionPipelineService.js";
import { createAetherAbilityRouter } from "../../src/modules/task-collections/application/createAetherAbilityRouter.js";
import { createAetherAbilityInputResolver } from "../../src/modules/task-collections/application/createAetherAbilityInputResolver.js";
import { createAetherOptionalAbilityExecutor } from "../../src/modules/task-collections/application/createAetherOptionalAbilityExecutor.js";

test("runs a complete Aether task through routing, chained abilities, resource resolution, execution, verification and delivery", async () => {
  const calls = [];
  const auditEvents = [];
  const progress = [];
  const task = {
    id: 501,
    title: "Brainstorm ideas to solve this problem",
    description: "Brainstorm practical ideas to solve this problem and prepare a concise report.",
    priority: "HIGH",
    status: "TODO",
  };

  const abilityRouter = createAetherAbilityRouter({ availableAbilityIds: [12, 13] });
  const abilityInputResolver = createAetherAbilityInputResolver();
  const optionalAbilityExecutor = createAetherOptionalAbilityExecutor({
    abilities: {
      12: {
        async generateIdeas(input) {
          calls.push(["ideas", input]);
          return { summary: "Generated practical options", ideas: [{ title: "Option A" }, { title: "Option B" }] };
        },
      },
      13: {
        async solveProblem(input) {
          calls.push(["problem", input]);
          assert.match(input.context, /Generated practical options/);
          return { problemStatement: "The report needs a practical solution.", solutions: [{ title: "Option A" }] };
        },
      },
    },
  });

  const service = createAetherTaskExecutionPipelineService({
    taskService: {
      async getIndependent(input) {
        calls.push(["task", input]);
        return task;
      },
    },
    taskUnderstandingAbility: {
      async understand(input) {
        calls.push(["understand", input]);
        return { understood: true, analysis: { taskSummary: task.title, goal: "Prepare a solution report", needsClarification: false } };
      },
    },
    taskAnalysisAbility: {
      async analyze(input) {
        calls.push(["analysis", input]);
        return { analysis: { summary: "Generate and evaluate solutions", requiredResources: [], requiredTools: [], requiredUtilities: [], successCriteria: ["A practical solution is presented"] } };
      },
    },
    taskDecompositionAbility: {
      async decompose(input) {
        calls.push(["decomposition", input]);
        return { decomposition: { subtasks: [{ id: "s1", objective: "Generate and evaluate options" }] } };
      },
    },
    executionPlanningAbility: {
      async plan(input) {
        calls.push(["planning", input]);
        return { plan: { readiness: "READY", approvalRequired: false, steps: [{ id: "p1", title: "Prepare report" }] } };
      },
    },
    resourceResolutionAbility: {
      async resolve(input) {
        calls.push(["resources", input]);
        return { readiness: "READY", assignedResources: [], gaps: [], resourceRequests: [] };
      },
    },
    taskExecutionService: {
      async execute(input) {
        calls.push(["execution", input]);
        return { success: true, data: { executionId: 8801, status: "SUCCEEDED", resultText: "Execution output" } };
      },
    },
    executionEvidenceAdapter: {
      adapt({ execution }) {
        calls.push(["evidence", execution]);
        return { status: "SUCCEEDED", results: [{ status: "SUCCEEDED", output: "Execution output" }] };
      },
    },
    executionVerificationAbility: {
      async verify(input) {
        calls.push(["verification", input]);
        return { verified: true, status: "VERIFIED", summary: { criteriaTotal: 1, criteriaPassed: 1, criteriaFailed: 0, criteriaUncertain: 0 }, criteria: [{ criterion: "A practical solution is presented", status: "PASS" }], executionIssues: [] };
      },
    },
    taskResultDeliveryAbility: {
      prepare(input) {
        calls.push(["delivery", input]);
        return { content: "Final Aether report", format: "markdown" };
      },
    },
    executionLearningAbility: {
      async learn(input) {
        calls.push(["learning", input]);
        return { analyzed: true, signals: ["solution report completed"] };
      },
    },
    abilityRouter,
    abilityInputResolver,
    optionalAbilityExecutor,
    abilityExecutionAudit: async event => auditEvents.push(event),
  });

  const result = await service.execute({
    taskId: task.id,
    ownerUserId: 77,
    requestId: "aether-e2e-001",
    userPreferences: { outputFormat: "markdown" },
    onProgress: event => progress.push(event),
  });

  assert.deepEqual(calls.map(item => item[0]), [
    "task", "understand", "analysis", "ideas", "problem",
    "decomposition", "planning", "resources", "execution",
    "evidence", "verification", "delivery", "learning",
  ]);
  assert.equal(result.resultText, "Final Aether report");
  assert.equal(result.aetherPipeline.status, "POST_EXECUTION_PROCESSED");
  assert.equal(result.aetherPipeline.stages.verification, "VERIFIED");
  assert.equal(result.aetherPipeline.stages.delivery, "PREPARED");
  assert.equal(result.aetherPipeline.stages.learning, "ANALYZED_NOT_PERSISTED");
  assert.deepEqual(result.aetherPipeline.optionalAbilityExecution.chaining.completedAbilityIds, [12, 13]);
  assert.equal(result.aetherPipeline.optionalAbilityExecution.failed, 0);
  assert.ok(auditEvents.some(event => event.eventType === "COMPLETED" && event.abilityId === 12));
  assert.ok(auditEvents.some(event => event.eventType === "COMPLETED" && event.abilityId === 13));
  assert.equal(calls.find(item => item[0] === "execution")[1].taskId, task.id);
  assert.ok(progress.some(item => item.progress === 100));
});

test("does not execute the base task when required resources are unavailable", async () => {
  let executionCalls = 0;
  const service = createAetherTaskExecutionPipelineService({
    taskService: { async getIndependent() { return { id: 502, title: "Prepare report", description: "Prepare report" }; } },
    taskUnderstandingAbility: { async understand() { return { analysis: { needsClarification: false } }; } },
    taskAnalysisAbility: { async analyze() { return { analysis: { summary: "Report", requiredResources: ["research"], requiredTools: [], requiredUtilities: [] } }; } },
    taskDecompositionAbility: { async decompose() { return { decomposition: { subtasks: [] } }; } },
    executionPlanningAbility: { async plan() { return { plan: { readiness: "READY", approvalRequired: false, steps: [] } }; } },
    resourceResolutionAbility: { async resolve() { return { readiness: "BLOCKED", gaps: ["research"], resourceRequests: [{ capability: "research", resourceType: "TOOL" }] }; } },
    resourceRequestService: { async submitMissing() { return { submitted: true }; } },
    taskExecutionService: { async execute() { executionCalls += 1; return { success: true }; } },
  });

  await assert.rejects(
    () => service.execute({ taskId: 502, ownerUserId: 77 }),
    error => error.code === "AETHER_RESOURCE_RESOLUTION_BLOCKED",
  );
  assert.equal(executionCalls, 0);
});
