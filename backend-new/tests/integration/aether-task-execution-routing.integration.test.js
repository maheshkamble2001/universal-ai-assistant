import test from "node:test";
import assert from "node:assert/strict";
import { createMainAIService } from "../../src/modules/ai/application/createMainAIService.js";
import { createTaskAIResourceResolver } from "../../src/modules/task-collections/application/createTaskAIResourceResolver.js";
import { createTaskResourceAssignmentService } from "../../src/modules/task-collections/application/taskResourceAssignmentService.js";
import { createTaskExecutionService } from "../../src/modules/task-collections/application/taskExecutionService.js";

function buildTaskExecutionHarness() {
  const assignmentRows = [];
  const historyRows = [];
  const calls = [];
  const Task = {
    async findOne({ where }) {
      return where.id === 501 && where.owner_user_id === 7 && where.archived_at === null
        ? { id: 501, owner_user_id: 7, archived_at: null }
        : null;
    },
    async findAll() { return []; },
  };
  const TaskResourceAssignment = {
    async findAll({ where }) {
      return assignmentRows.filter(row =>
        row.owner_user_id === where.owner_user_id
        && row.task_id === where.task_id
        && row.status === where.status
        && row.archived_at === where.archived_at
      );
    },
    async findOne({ where }) {
      return assignmentRows.find(row =>
        row.owner_user_id === where.owner_user_id
        && row.task_id === where.task_id
        && row.resource_type === where.resource_type
        && row.status === where.status
        && row.archived_at === where.archived_at
        && (where.is_primary !== true || row.is_primary === true)
      ) || null;
    },
    async update(changes, { where }) {
      for (const row of assignmentRows) {
        if (row.owner_user_id === where.owner_user_id
          && row.task_id === where.task_id
          && row.resource_type === where.resource_type
          && row.status === where.status
          && row.archived_at === where.archived_at) Object.assign(row, changes);
      }
    },
    async create(input) {
      const row = { id: assignmentRows.length + 1, ...input };
      assignmentRows.push(row);
      return row;
    },
  };
  const runtimeModelMapping = {
    async resolveEligibleModels() {
      return [{ providerId: "groq", modelKey: "llama-3.3-70b-versatile" }];
    },
  };
  const taskResourceAssignmentService = createTaskResourceAssignmentService({
    Task, TaskResourceAssignment, runtimeModelMapping,
  });
  const mainAIService = createMainAIService({
    env: { ANTHROPIC_API_KEY: "integration-test-key" },
    generateInteraction: async input => {
      calls.push({ type: "main-ai", model: input.model, input: input.input });
      return { text: "MAIN_AI_TASK_EXECUTION_SUCCEEDED", interactionId: "main-ai-task-1" };
    },
  });
  const runtimeRegistry = {
    getModel: () => ({ configured: true, capability: "chat-completion" }),
    async executeModel(providerId, modelKey, input) {
      calls.push({ type: "assigned-ai", providerId, modelKey, input });
      return { providerId, provider: "Groq", modelKey, model: modelKey, reply: "ASSIGNED_AI_TASK_EXECUTION_SUCCEEDED" };
    },
  };
  const taskAIResourceResolver = createTaskAIResourceResolver({
    getTaskAIResourceAssignment: args => taskResourceAssignmentService.getPrimaryAIModel(args),
    runtimeRegistry, runtimeModelMapping, mainAIService,
  });
  const taskService = {
    async getIndependent({ taskId, ownerUserId }) {
      if (Number(taskId) !== 501 || Number(ownerUserId) !== 7) {
        throw Object.assign(new Error("Task not found."), { code: "NOT_FOUND", statusCode: 404 });
      }
      return { id: 501, title: "Prepare a short task report", description: "Create a concise report.", status: "TODO", priority: "NORMAL" };
    },
  };
  const TaskExecutionPrompt = {
    async findOne() { return null; },
  };
  const TaskExecutionHistory = {
    async findOne({ where }) {
      if (where.status === "RUNNING") return historyRows.find(row =>
        row.owner_user_id === where.owner_user_id && row.task_id === where.task_id && row.status === "RUNNING"
      ) || null;
      return null;
    },
    async create(input) {
      const row = {
        id: historyRows.length + 1, ...input,
        async update(changes) { Object.assign(this, changes); },
      };
      historyRows.push(row);
      return row;
    },
  };
  const TaskDependency = { async findAll() { return []; } };
  const service = createTaskExecutionService({
    Task, TaskDependency, TaskExecutionPrompt, TaskExecutionHistory, taskService,
    mainAIService, taskAIResourceResolver, taskResourceAssignmentService,
  });
  return { service, taskResourceAssignmentService, calls, historyRows };
}

test("Task Execution Service persists and returns the real Main AI routing result when no model is assigned", async () => {
  const { service, calls, historyRows } = buildTaskExecutionHarness();
  const result = await service.execute({ ownerUserId: 7, taskId: 501, responseLanguage: "en" });

  assert.equal(result.status, "SUCCEEDED");
  assert.equal(result.result_text, "MAIN_AI_TASK_EXECUTION_SUCCEEDED");
  assert.equal(result.provider, "Anthropic Claude");
  assert.equal(result.model, "claude-haiku-5-5");
  assert.equal(result.input_snapshot.resourceRouting.executor, "main-ai");
  assert.deepEqual(calls.map(call => call.type), ["main-ai"]);
  assert.equal(historyRows.length, 1);
});

test("Task Execution Service uses the task's persisted primary AI model and records routing metadata", async () => {
  const { service, taskResourceAssignmentService, calls, historyRows } = buildTaskExecutionHarness();
  const assignment = await taskResourceAssignmentService.create({
    ownerUserId: 7,
    taskId: 501,
    input: {
      resourceType: "AI_MODEL",
      resourceKey: "groq:llama-3.3-70b-versatile",
      providerSlug: "groq",
      modelKey: "llama-3.3-70b-versatile",
      isPrimary: true,
    },
  });

  const result = await service.execute({ ownerUserId: 7, taskId: 501, responseLanguage: "en" });

  assert.equal(result.status, "SUCCEEDED");
  assert.equal(result.result_text, "ASSIGNED_AI_TASK_EXECUTION_SUCCEEDED");
  assert.equal(result.provider, "Groq");
  assert.equal(result.input_snapshot.resourceRouting.executor, "task-assigned-ai");
  assert.equal(result.input_snapshot.resourceRouting.assignedResourceId, assignment.id);
  assert.deepEqual(calls.map(call => call.type), ["assigned-ai"]);
  assert.equal(historyRows.length, 1);
});
