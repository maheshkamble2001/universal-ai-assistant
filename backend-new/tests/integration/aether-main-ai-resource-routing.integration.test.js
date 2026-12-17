import test from "node:test";
import assert from "node:assert/strict";
import { createMainAIService } from "../../src/modules/ai/application/createMainAIService.js";
import { createTaskAIResourceResolver } from "../../src/modules/task-collections/application/createTaskAIResourceResolver.js";
import { createTaskResourceAssignmentService } from "../../src/modules/task-collections/application/taskResourceAssignmentService.js";

function createHarness({ eligibleModels = [{ providerId: "groq", modelKey: "llama-3.3-70b-versatile" }] } = {}) {
  const assignmentRows = [];
  const calls = [];
  const Task = {
    async findOne({ where }) {
      return where.id === 501 && where.owner_user_id === 7 && where.archived_at === null
        ? { id: 501, owner_user_id: 7, archived_at: null }
        : null;
    },
  };
  const TaskResourceAssignment = {
    async findOne({ where }) {
      return assignmentRows.find(row =>
        row.owner_user_id === where.owner_user_id
        && row.task_id === where.task_id
        && row.resource_type === where.resource_type
        && row.status === where.status
        && row.archived_at === where.archived_at
        && row.is_primary === where.is_primary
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
    async resolveEligibleModels() { return eligibleModels; },
  };
  const assignmentService = createTaskResourceAssignmentService({
    Task,
    TaskResourceAssignment,
    runtimeModelMapping,
  });
  const mainAIService = createMainAIService({
    env: { ANTHROPIC_API_KEY: "integration-test-key" },
    generateInteraction: async input => {
      calls.push({ type: "main-ai", input });
      return {
        text: "MAIN_AI_EXECUTION_OK",
        interactionId: "main-ai-integration-1",
        usage: { inputTokens: 12, outputTokens: 5 },
      };
    },
  });
  const runtimeRegistry = {
    getModel: () => ({ configured: true, capability: "chat-completion" }),
    async executeModel(providerId, modelKey, input) {
      calls.push({ type: "assigned-model", providerId, modelKey, input });
      return {
        providerId,
        provider: "Groq",
        modelKey,
        model: "llama-3.3-70b",
        reply: "TASK_ASSIGNED_MODEL_OK",
      };
    },
  };
  const resolver = createTaskAIResourceResolver({
    getTaskAIResourceAssignment: args => assignmentService.getPrimaryAIModel(args),
    runtimeRegistry,
    runtimeModelMapping,
    mainAIService,
  });
  return { assignmentService, resolver, calls };
}

test("routes an unassigned task through the real Main AI service and Claude Haiku adapter contract", async () => {
  const { resolver, calls } = createHarness();
  const result = await resolver.generateForTask({
    ownerUserId: 7,
    taskId: 501,
    message: "Prepare the requested task output.",
    responseLanguage: "en",
  });

  assert.equal(result.reply, "MAIN_AI_EXECUTION_OK");
  assert.equal(result.routing.executor, "main-ai");
  assert.equal(result.routing.fallbackUsed, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, "main-ai");
  assert.equal(calls[0].input.model, "claude-haiku-5-5");
  assert.equal(calls[0].input.apiKey, "integration-test-key");
});

test("uses the persisted primary task AI assignment instead of Main AI when the assigned model is eligible", async () => {
  const { assignmentService, resolver, calls } = createHarness();
  const assignment = await assignmentService.create({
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

  const result = await resolver.generateForTask({
    ownerUserId: 7,
    taskId: 501,
    message: "Use the task's assigned model.",
  });

  assert.equal(assignment.is_primary, true);
  assert.equal(result.reply, "TASK_ASSIGNED_MODEL_OK");
  assert.equal(result.routing.executor, "task-assigned-ai");
  assert.equal(result.routing.assignedResourceId, assignment.id);
  assert.deepEqual(calls.map(call => call.type), ["assigned-model"]);
});

test("does not substitute Main AI when a user explicitly selects an unavailable model", async () => {
  const { resolver, calls } = createHarness({ eligibleModels: [] });
  await assert.rejects(
    resolver.generateForTask({
      ownerUserId: 7,
      taskId: 501,
      message: "Use my selected model.",
      userPreferences: { providerId: "groq", modelKey: "unavailable-model" },
    }),
    error => error.code === "USER_SELECTED_AI_MODEL_UNAVAILABLE" && error.statusCode === 409,
  );
  assert.equal(calls.length, 0);
});
