import test from "node:test";
import assert from "node:assert/strict";
import { createAITaskStructurePlanner } from "../../../../src/modules/task-collections/application/createAITaskStructurePlanner.js";

const plan = {
  collection: { name: "Software Development", description: "Development work", visibility: "PRIVATE" },
  categories: [{
    name: "Backend Development",
    description: "Server-side work",
    taskTypes: [{ name: "API Development", description: "Build APIs" }],
  }],
  tasks: [{
    title: "Create login API",
    description: "Implement the login endpoint",
    categoryName: "Backend Development",
    taskTypeName: "API Development",
    priority: "HIGH",
    context: { purpose: "Deliver secure authentication", method: "Implement and test endpoint", recurrence: "NONE", locationType: "REMOTE", estimatedDurationMinutes: 120 },
  }],
};

function setup({ settings = { enabled: true, actions: { generateStructure: true } }, reply = JSON.stringify(plan), failTask = false } = {}) {
  const calls = { audit: [], categories: [], taskTypes: [], tasks: [], contexts: [], archived: [], collectionInput: null, aiConfig: null };
  const collectionService = {
    async list() { return { rows: [] }; },
    async create(args) { calls.collectionInput = args; return { id: 44, ...args.input }; },
    async archive(args) { calls.archived.push(args); return { id: args.id, status: "ARCHIVED" }; },
  };
  const taxonomyService = {
    async listCategories() { return []; },
    async createCategory(args) {
      const item = { id: 7, ...args.input };
      calls.categories.push(item);
      return item;
    },
    async listTaskTypes() { return []; },
    async createTaskType(args) {
      const item = { id: 9, ...args.input };
      calls.taskTypes.push(item);
      return item;
    },
  };
  const taskService = {
    async create(args) {
      if (failTask) throw Object.assign(new Error("task insert failed"), { code: "TASK_INSERT_FAILED", statusCode: 503 });
      calls.tasks.push(args);
      return { id: 101, ...args.input };
    },
  };
  const planner = createAITaskStructurePlanner({
    mainAIService: { async generate(config) { calls.aiConfig = config; return { reply }; } },
    collectionService,
    taxonomyService,
    taskService,
    autonomySettingsRepository: { async getForUser(id) { assert.equal(id, 8); return settings; } },
    auditRepository: { async record(event) { calls.audit.push(event); } },
    taskContextRepository: { async createForTask(args) { calls.contexts.push(args); } },
  });
  return { planner, calls };
}

test("auto-generates a useful collection when no specific instruction is supplied", async () => {
  const { planner, calls } = setup();
  const result = await planner.generate({ actor: { userId: 8 } });
  assert.equal(result.executed, true);
  assert.equal(calls.aiConfig.maxOutputTokens, 4000);
  assert.equal(result.collection.id, 44);
  assert.equal(result.categoriesCreatedOrReused, 1);
  assert.equal(result.taskTypesCreatedOrReused, 1);
  assert.equal(result.tasksCreated, 1);
  assert.equal(calls.collectionInput.ownerUserId, 8);
  assert.equal(calls.collectionInput.input.source, "AI");
  assert.equal(calls.categories[0].name, "Backend Development");
  assert.equal(calls.taskTypes[0].name, "API Development");
  assert.equal(calls.tasks[0].ownerUserId, 8);
  assert.equal(calls.tasks[0].input.source, "AI");
  assert.equal(calls.contexts.length, 1);
  assert.equal(calls.contexts[0].taskId, 101);
  assert.equal(calls.contexts[0].values.purpose, "Deliver secure authentication");
  assert.equal(calls.contexts[0].values.estimatedDurationMinutes, 120);
  assert.deepEqual(calls.audit.map((item) => item.outcome), ["ATTEMPTED", "SUCCEEDED"]);
  assert.equal(calls.audit[0].collectionId, null);
});

test("does not call Main AI when autonomy is disabled", async () => {
  const { planner } = setup({ settings: { enabled: false, actions: { generateStructure: true } } });
  await assert.rejects(planner.generate({ instruction: "Create a collection", actor: { userId: 8 } }), error => error.code === "AI_STRUCTURE_AUTONOMY_DISABLED");
});

test("generates without a separate management RBAC permission when autonomy is enabled", async () => {
  const { planner, calls } = setup();
  const result = await planner.generate({ instruction: "Create a collection", actor: { userId: 8 } });
  assert.equal(result.executed, true);
  assert.equal(calls.collectionInput.ownerUserId, 8);
});

test("returns clarification without creating records", async () => {
  const { planner, calls } = setup({ reply: JSON.stringify({ needsClarification: true, question: "Which work area?" }) });
  const result = await planner.generate({ instruction: "Organize my work", actor: { userId: 8 } });
  assert.equal(result.needsClarification, true);
  assert.equal(calls.collectionInput, null);
  assert.equal(calls.audit.length, 0);
});

test("archives partially created collection and records failure when a later task insert fails", async () => {
  const { planner, calls } = setup({ failTask: true });
  await assert.rejects(planner.generate({ instruction: "Create a development workspace", actor: { userId: 8 } }), error => error.code === "TASK_INSERT_FAILED" && error.partialCollectionId === 44);
  assert.deepEqual(calls.archived, [{ id: 44, ownerUserId: 8 }]);
  assert.deepEqual(calls.audit.map((item) => item.outcome), ["ATTEMPTED", "FAILED"]);
});

test("rejects tasks that reference unknown generated categories", async () => {
  const invalid = { ...plan, tasks: [{ title: "Orphan task", categoryName: "Unknown" }] };
  const { planner, calls } = setup({ reply: JSON.stringify(invalid) });
  await assert.rejects(planner.generate({ instruction: "Create something", actor: { userId: 8 } }), error => error.code === "AI_STRUCTURE_INVALID");
  assert.equal(calls.collectionInput, null);
});

test("rejects an AI-generated collection name that already exists before writing", async () => {
  const duplicatePlan = JSON.stringify(plan);
  const calls = { created: false };
  const planner = createAITaskStructurePlanner({
    mainAIService: { async generate() { return { reply: duplicatePlan }; } },
    collectionService: {
      async list() { return { rows: [{ name: "software development" }] }; },
      async create() { calls.created = true; },
      async archive() {},
    },
    taxonomyService: { async listCategories() { return []; }, async createCategory() {}, async listTaskTypes() { return []; }, async createTaskType() {} },
    taskService: { async create() {} },
    autonomySettingsRepository: { async getForUser() { return { enabled: true, actions: { generateStructure: true } }; } },
    auditRepository: { async record() {} },
  });
  await assert.rejects(planner.generate({ instruction: "Create a development collection", actor: { userId: 8 } }), error => error.code === "AI_STRUCTURE_DUPLICATE_COLLECTION");
  assert.equal(calls.created, false);
});
