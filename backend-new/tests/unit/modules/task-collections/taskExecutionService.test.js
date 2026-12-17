import test from "node:test";
import assert from "node:assert/strict";
import { createTaskExecutionService } from "../../../../src/modules/task-collections/application/taskExecutionService.js";
import { createAetherResourceConfigurationFingerprint } from "../../../../src/modules/task-collections/application/createAetherResourceConfigurationFingerprint.js";

function setup({
  taskStatus = "TODO",
  prerequisiteStatus = "DONE",
  dependencies = [{ id: 1, depends_on_task_id: 20 }],
  previousHistoryStatus = "FAILED",
  previousPromptId = 5,
  runningExecution = false,
  assignedResources = [],
  resourceOutcomes = null,
  archivedTask = false,
  collectionLinkedTask = false,
  taskDescription = "Task description",
  implementationApprovals = [],
  changeScopeApprovals = [],
} = {}) {
  const calls = [];
  const Task = {
    async findAll(input) {
      calls.push(["Task.findAll", input]);
      return dependencies.map((edge) => ({
        id: edge.depends_on_task_id,
        title: "Prerequisite",
        status: prerequisiteStatus,
        priority: "NORMAL",
        collection_id: 4,
      }));
    },
  };
  const TaskDependency = {
    async findAll(input) {
      calls.push(["TaskDependency.findAll", input]);
      return dependencies;
    },
  };
  const TaskExecutionPrompt = {
    async findOne(input) {
      calls.push(["Prompt.findOne", input]);
      return {
        id: 5,
        name: "Prompt",
        version: 1,
        execution_mode: "EXECUTE",
        prompt_template: "Do {{task.title}}",
      };
    },
  };
  const historyRows = new Map([[
    44,
    {
      id: 44,
      owner_user_id: 7,
      task_id: 10,
      prompt_id: previousPromptId,
      status: previousHistoryStatus,
      input_snapshot: { additionalInstructions: "Preserve the original instruction." },
    },
  ]]);
  if (runningExecution) {
    historyRows.set(45, { id: 45, owner_user_id: 7, task_id: 10, status: "RUNNING" });
  }
  const TaskExecutionHistory = {
    async create(input) {
      calls.push(["History.create", input]);
      const row = {
        id: 9,
        ...input,
        async update(changes) {
          Object.assign(this, changes);
        },
      };
      historyRows.set(9, row);
      return row;
    },
    async findOne({ where }) {
      if (where.status === "RUNNING") {
        return [...historyRows.values()].find((row) =>
          row.owner_user_id === where.owner_user_id
          && row.task_id === where.task_id
          && row.status === "RUNNING") || null;
      }
      const row = historyRows.get(Number(where.id));
      return row?.owner_user_id === where.owner_user_id ? row : null;
    },
    async findAndCountAll() {
      return { count: 0, rows: [] };
    },
  };
  const taskService = {
    async getIndependent() {
      if (archivedTask || collectionLinkedTask) throw Object.assign(new Error("Task was not found."), { code: "NOT_FOUND", statusCode: 404 });
      return {
        id: 10,
        title: "Current task",
        description: taskDescription,
        status: taskStatus,
        priority: "NORMAL",
      };
    },
    async listAll(input) {
      calls.push(["Task.listAll", input]);
      return { rows: archivedTask ? [] : [{ id: 10, title: "Current task", description: taskDescription, status: taskStatus, priority: "NORMAL", collection_id: collectionLinkedTask ? 4 : null }], pagination: { totalPages: 1 } };
    },
  };
  const mainAIService = {
    async generate() {
      calls.push(["AI.generate"]);
      return { text: "Completed work product." };
    },
  };
  const approvalService = { async list(input) { calls.push(["Approval.list", input]); return { data: input.requestType === "AETHER_IMPLEMENTATION" ? implementationApprovals : changeScopeApprovals, pagination: { totalPages: 1 } }; } };
  const service = createTaskExecutionService({
    Task,
    TaskDependency,
    TaskExecutionPrompt,
    TaskExecutionHistory,
    taskService,
    mainAIService,
    approvalService,
    taskResourceAssignmentService: { async list() { return assignedResources; } },
    taskResourceExecutionRegistry: { plan(items) { return items.map((item) => ({ assignmentId: item.id, resourceType: item.resource_type, state: "PENDING_ADAPTER", executionAllowed: false })); }, async executeConfigured(items) { calls.push(["Resource.executeConfigured", items]); return resourceOutcomes || items.filter((item) => item.configuration_json?.execution?.enabled === true).map((item) => ({ assignmentId: item.id, resourceType: item.resource_type, resourceKey: item.resource_key, operation: item.configuration_json.execution.operation, status: "SUCCEEDED", result: { repository: "owner/repo" } })); } },
  });
  return { service, calls };
}

test("resource execution plan is task-scoped and returns readiness summary", async () => {
  const { service } = setup({
    assignedResources: [
      { id: 31, resource_id: 55, resource_type: "TOOL", display_name: "GitHub CLI" },
      { id: 32, resource_type: "AI_MODEL", display_name: "Assigned model" },
    ],
  });
  const plan = await service.getResourceExecutionPlan({ ownerUserId: 7, taskId: 10 });
  assert.equal(plan.taskId, 10);
  assert.equal(plan.summary.total, 2);
  assert.equal(plan.resources.length, 2);
  assert.equal(plan.resources[0].state, "PENDING_ADAPTER");
  assert.equal(plan.canExecuteResources, false);
});

test("execution readiness is false while a BLOCKS prerequisite is unfinished", async () => {
  const { service } = setup({ prerequisiteStatus: "IN_PROGRESS" });
  const readiness = await service.getReadiness({ ownerUserId: 7, taskId: 10 });
  assert.equal(readiness.eligible, false);
  assert.equal(readiness.blockers.length, 1);
  assert.equal(readiness.blockers[0].taskId, 20);
  assert.equal(readiness.blockers[0].reason, "PREREQUISITE_NOT_DONE");
});

test("execution readiness becomes true when all BLOCKS prerequisites are DONE", async () => {
  const { service } = setup();
  const readiness = await service.getReadiness({ ownerUserId: 7, taskId: 10 });
  assert.equal(readiness.eligible, true);
  assert.equal(readiness.blockers.length, 0);
});

test("execution uses the system default prompt when promptId is omitted", async () => {
  const { service, calls } = setup();
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(created.prompt_id, null);
  assert.equal(created.prompt_name_snapshot, "System Default Execution Prompt");
  assert.equal(created.input_snapshot.promptSource, "SYSTEM_DEFAULT");
  assert.match(created.prompt_snapshot, /Current task/);
  assert.equal(calls.some(([name]) => name === "Prompt.findOne"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), true);
});

test("execution continues to use an explicitly selected saved prompt", async () => {
  const { service, calls } = setup();
  await service.execute({ ownerUserId: 7, taskId: 10, promptId: 5 });
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(created.prompt_id, 5);
  assert.equal(created.prompt_name_snapshot, "Prompt");
  assert.equal(created.input_snapshot.promptSource, "USER_SAVED");
  assert.equal(calls.some(([name]) => name === "Prompt.findOne"), true);
});

test("retry creates a new execution using the original saved prompt and instructions", async () => {
  const { service, calls } = setup();
  const result = await service.retryExecution({ ownerUserId: 7, executionId: 44, requestId: "retry-request" });
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(created.task_id, 10);
  assert.equal(created.prompt_id, 5);
  assert.equal(created.input_snapshot.additionalInstructions, "Preserve the original instruction.");
  assert.equal(created.input_snapshot.retryOfExecutionId, 44);
});

test("retry preserves the system default prompt when the failed execution had no promptId", async () => {
  const { service, calls } = setup({ previousPromptId: null });
  const result = await service.retryExecution({ ownerUserId: 7, executionId: 44 });
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(created.prompt_id, null);
  assert.equal(created.input_snapshot.promptSource, "SYSTEM_DEFAULT");
  assert.equal(created.input_snapshot.retryOfExecutionId, 44);
});

test("retry rejects executions that did not fail", async () => {
  const { service, calls } = setup({ previousHistoryStatus: "SUCCEEDED" });
  await assert.rejects(
    service.retryExecution({ ownerUserId: 7, executionId: 44 }),
    (error) => error.code === "TASK_EXECUTION_NOT_RETRYABLE" && error.statusCode === 409,
  );
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});

test("AI execution is rejected before history or AI calls when prerequisites are unfinished", async () => {
  const { service, calls } = setup({ prerequisiteStatus: "TODO" });
  await assert.rejects(
    service.execute({ ownerUserId: 7, taskId: 10 }),
    (error) => error.code === "TASK_EXECUTION_BLOCKED" && error.statusCode === 409,
  );
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});

test("execution rejects a second run while the same task already has a RUNNING history record", async () => {
  const { service, calls } = setup({ runningExecution: true });
  await assert.rejects(
    service.execute({ ownerUserId: 7, taskId: 10 }),
    (error) => error.code === "TASK_EXECUTION_ALREADY_RUNNING" && error.statusCode === 409,
  );
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});

test("execution snapshots assigned resources as pending adapters without claiming external execution", async () => {
  const { service, calls } = setup({
    assignedResources: [{ id: 31, resource_id: 55, resource_type: "TOOL", display_name: "GitHub CLI" }],
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(created.input_snapshot.resourceExecutionPlan[0].state, "PENDING_ADAPTER");
  assert.equal(created.input_snapshot.resourceExecutionPlan[0].executionAllowed, false);
  assert.match(created.prompt_snapshot, /ASSIGNED RESOURCE EXECUTION PLAN/);
});

test("executes explicitly enabled resource operations and persists their results before Main AI", async () => {
  const { service, calls } = setup({
    assignedResources: [{
      id: 32,
      resource_id: 56,
      resource_type: "TOOL",
      resource_key: "github",
      display_name: "GitHub",
      configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY", input: { owner: "owner", repo: "repo" } } },
    }],
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const created = calls.find(([name]) => name === "History.create")[1];
  const executionCallIndex = calls.findIndex(([name]) => name === "Resource.executeConfigured");
  const aiCallIndex = calls.findIndex(([name]) => name === "AI.generate");
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(executionCallIndex > -1, true);
  assert.equal(executionCallIndex < aiCallIndex, true);
  assert.equal(result.input_snapshot.resourceExecutionResults[0].status, "SUCCEEDED");
  assert.equal(result.input_snapshot.resourceExecutionSummary.succeeded, 1);
  assert.match(result.prompt_snapshot, /EXTERNAL TOOL EXECUTION RESULTS/);
  assert.match(result.prompt_snapshot, /owner\/repo/);
});


test("resource execution summary counts partial failures, rejected and skipped operations", async () => {
  const { service, calls } = setup({
    assignedResources: [{ id: 31, resource_type: "TOOL", configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY" } } }],
    resourceOutcomes: [
      { assignmentId: 31, resourceType: "TOOL", operation: "GET_REPOSITORY", status: "SUCCEEDED", result: { ok: true } },
      { assignmentId: 32, resourceType: "API", operation: "GET_JSON", status: "FAILED", code: "UPSTREAM_ERROR" },
      { assignmentId: 33, resourceType: "LIBRARY", operation: "RUN", status: "REJECTED", code: "RESOURCE_OPERATION_NOT_ALLOWED" },
      { assignmentId: 34, resourceType: "ENVIRONMENT", operation: "CHECK", status: "SKIPPED", code: "RESOURCE_ADAPTER_UNAVAILABLE" },
    ],
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(result.input_snapshot.resourceExecutionSummary, { total: 4, succeeded: 1, failed: 1, rejected: 1, skipped: 1, other: 0, completed: 4, hasIssues: true });
  assert.match(result.prompt_snapshot, /"hasIssues":true/);
});

test("retry cannot execute a task that has since been archived", async () => {
  const { service, calls } = setup({ archivedTask: true });
  await assert.rejects(
    service.retryExecution({ ownerUserId: 7, executionId: 44 }),
    error => error.code === "NOT_FOUND" && error.statusCode === 404,
  );
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});


test("AI execution resolves collection-linked tasks through the owner's task list", async () => {
  const { service, calls } = setup({ collectionLinkedTask: true });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(calls.some(([name]) => name === "Task.listAll"), true);
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(created.task_id, 10);
});


test("explicit user-selected model is blocked when the task AI resolver is unavailable", async () => {
  const { service, calls } = setup();
  await assert.rejects(
    service.execute({
      ownerUserId: 7,
      taskId: 10,
      userPreferences: { providerId: "groq", modelKey: "llama-3.3-70b-versatile" },
    }),
    error => error.code === "USER_SELECTED_AI_MODEL_ROUTER_UNAVAILABLE" && error.statusCode === 503,
  );
  assert.equal(calls.some(([name]) => name === "History.create" || name === "AI.generate"), false);
});


test("Aether improvement implementation is blocked until its separate Admin approval is approved", async () => {
  const { service, calls } = setup({
    taskDescription: "Recommendation: ability-13-failure-rate",
    implementationApprovals: [{ requestType: "AETHER_IMPLEMENTATION", status: "PENDING_APPROVAL", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
  });
  await assert.rejects(
    service.execute({ ownerUserId: 7, taskId: 10 }),
    error => error.code === "AETHER_IMPLEMENTATION_APPROVAL_REQUIRED" && error.statusCode === 409,
  );
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});

test("Aether improvement implementation proceeds only after separate Admin approval", async () => {
  const { service, calls } = setup({
    taskDescription: "Recommendation: ability-13-failure-rate",
    implementationApprovals: [{ requestType: "AETHER_IMPLEMENTATION", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  assert.equal(result.status, "SUCCEEDED");
  assert.equal(calls.some(([name]) => name === "Approval.list"), true);
  assert.equal(calls.some(([name]) => name === "AI.generate"), true);
});


test("Aether scope discovery executes only explicitly configured read-only resources", async () => {
  const { service, calls } = setup({
    taskDescription: "Recommendation: ability-13-failure-rate",
    implementationApprovals: [{ requestType: "AETHER_IMPLEMENTATION", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
    assignedResources: [
      { id: 51, resource_type: "API", display_name: "Repository read API", configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY" } } },
      { id: 52, resource_type: "TOOL", display_name: "Write tool", configuration_json: { execution: { enabled: true, operation: "UPDATE_FILE" } } },
      { id: 53, resource_type: "TOOL", display_name: "Unknown operation", configuration_json: { execution: { enabled: true, operation: "RUN_SCRIPT" } } },
    ],
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const invoked = calls.find(([name]) => name === "Resource.executeConfigured")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(invoked.map(resource => resource.id), [51]);
  assert.match(result.prompt_snapshot, /read-only scope discovery/i);
  assert.match(result.prompt_snapshot, /Write tool/);
});


test("Aether implementation is blocked while a submitted change scope is pending Admin approval", async () => {
  const { service, calls } = setup({
    taskDescription: "Recommendation: ability-13-failure-rate",
    implementationApprovals: [{ requestType: "AETHER_IMPLEMENTATION", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
    changeScopeApprovals: [{ requestType: "AETHER_CHANGE_SCOPE", status: "PENDING_APPROVAL", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
  });
  await assert.rejects(service.execute({ ownerUserId: 7, taskId: 10 }), error => error.code === "AETHER_CHANGE_SCOPE_APPROVAL_REQUIRED" && error.statusCode === 409);
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "Resource.executeConfigured"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});

test("approved Aether implementation runs only approved read resources and never invokes write resources", async () => {
  const assignedResources = [
    { id: 61, resource_type: "API", configuration_json: { execution: { enabled: true, operation: "GET_REPOSITORY", input: {} } } },
    { id: 62, resource_type: "TOOL", configuration_json: { execution: { enabled: true, operation: "UPDATE_FILE", input: { path: "backend-new/src/modules/ai/example.js" } } } },
    { id: 63, resource_type: "TOOL", configuration_json: { execution: { enabled: true, operation: "UPDATE_FILE", input: { path: "backend-new/src/modules/ai/other.js" } } } },
  ];
  const scopeManifest = {
    affectedFiles: [{ path: "backend-new/src/modules/ai/example.js" }],
    resources: [
      { assignmentId: 61, operation: "GET_REPOSITORY", access: "READ", configurationFingerprint: createAetherResourceConfigurationFingerprint(assignedResources[0]) },
      { assignmentId: 62, operation: "UPDATE_FILE", access: "WRITE", configurationFingerprint: createAetherResourceConfigurationFingerprint(assignedResources[1]) },
    ],
  };
  const { service, calls } = setup({
    taskDescription: "Recommendation: ability-13-failure-rate\\nPHASE 1 — SCOPE DISCOVERY ONLY. Inspect and report scope. Do not edit files. Deployment remains manual.",
    implementationApprovals: [{ requestType: "AETHER_IMPLEMENTATION", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
    changeScopeApprovals: [{ requestId: "scope-1", requestType: "AETHER_CHANGE_SCOPE", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" }, plan: { scopeManifest } }],
    assignedResources,
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const invoked = calls.find(([name]) => name === "Resource.executeConfigured")[1];
  const history = calls.find(([name]) => name === "History.create")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(invoked.map(resource => resource.id), [61]);
  assert.equal(history.input_snapshot.aetherChangeControl.phase, "APPROVED_IMPLEMENTATION");
  assert.equal(history.input_snapshot.aetherChangeControl.scopeApprovalId, "scope-1");
  assert.match(result.prompt_snapshot, /AETHER APPROVED CHANGE SCOPE/);
  assert.match(result.prompt_snapshot, /PHASE 2 — APPROVED IMPLEMENTATION ONLY/);
  assert.match(result.prompt_snapshot, /PATCH GENERATION ONLY/);
  assert.match(result.prompt_snapshot, /unified Git diff beginning with diff --git headers/);
});


test("approved Aether scope does not execute a resource after its configuration changes", async () => {
  const original = { id: 62, resource_type: "TOOL", configuration_json: { execution: { enabled: true, operation: "UPDATE_FILE", input: { path: "backend-new/src/modules/ai/example.js" } } } };
  const scopeManifest = {
    affectedFiles: [{ path: "backend-new/src/modules/ai/example.js" }],
    resources: [{ assignmentId: 62, operation: "UPDATE_FILE", access: "WRITE", configurationFingerprint: createAetherResourceConfigurationFingerprint(original) }],
  };
  const changed = { ...original, configuration_json: { execution: { enabled: true, operation: "UPDATE_FILE", input: { path: "backend-new/src/modules/ai/other.js" } } } };
  const { service, calls } = setup({
    taskDescription: "Recommendation: ability-13-failure-rate\\nPHASE 1 — SCOPE DISCOVERY ONLY. Inspect and report scope. Do not edit files. Deployment remains manual.",
    implementationApprovals: [{ requestType: "AETHER_IMPLEMENTATION", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" } }],
    changeScopeApprovals: [{ requestId: "scope-2", status: "APPROVED", target: { id: "10", recommendationId: "ability-13-failure-rate" }, plan: { scopeManifest } }],
    assignedResources: [changed],
  });
  const result = await service.execute({ ownerUserId: 7, taskId: 10 });
  const invoked = calls.find(([name]) => name === "Resource.executeConfigured")[1];
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(invoked, []);
  assert.match(result.prompt_snapshot, /AETHER APPROVED CHANGE SCOPE/);
});
