import test from "node:test";
import assert from "node:assert/strict";
import { createTaskService } from "../../../../src/modules/task-collections/application/taskService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async findActiveCategory(input) { calls.push(["findActiveCategory", input]); return { id: input.categoryId }; },
    async findActiveTaskType(input) { calls.push(["findActiveTaskType", input]); return { id: input.taskTypeId }; },
    async findActiveTags(input) { calls.push(["findActiveTags", input]); return input.tagIds.map(id => ({ id })); },
    async listOwned(input) { calls.push(["listOwned", input]); return { count: 1, rows: [{ id: 11, title: "Test task" }] }; },
    async findOwnedById(input) { calls.push(["findOwnedById", input]); return { id: input.taskId, category_id: 3, task_type_id: null, title: "Old title", description: "", status: "TODO", priority: "NORMAL", source: "MANUAL", due_at: null }; },
    async create(input) { calls.push(["create", input]); return { id: 12, ...input.values }; },
    async updateOwned(input) { calls.push(["updateOwned", input]); return { id: input.taskId, ...input.values }; },
    async archiveOwned(input) { calls.push(["archiveOwned", input]); return { id: input.taskId, archived_at: "now" }; },
    ...overrides,
  };
  return { service: createTaskService({ repository }), calls };
}

test("task listing verifies collection ownership and applies safe filters", async () => {
  const { service, calls } = setup();
  const result = await service.list({ collectionId: 7, ownerUserId: 9, page: 1, limit: 500, status: "TODO", priority: "HIGH" });
  assert.equal(result.rows[0].title, "Test task");
  assert.deepEqual(calls.at(-1)[1], { collectionId: 7, ownerUserId: 9, limit: 100, offset: 0, search: "", status: "TODO", priority: "HIGH", categoryId: null, tagIds: [] });
});


test("task listing filters by one or more active tags", async () => {
  const { service, calls } = setup();
  const result = await service.list({ collectionId: 7, ownerUserId: 9, tagIds: "4,5,4" });
  assert.equal(result.rows.length, 1);
  assert.deepEqual(calls.find(([name]) => name === "findActiveTags")[1], { collectionId: 7, tagIds: [4, 5] });
  assert.deepEqual(calls.find(([name]) => name === "listOwned")[1].tagIds, [4, 5]);
});

test("task listing rejects a tag that is not active in the collection", async () => {
  const { service, calls } = setup({ async findActiveTags() { return [4]; } });
  await assert.rejects(service.list({ collectionId: 7, ownerUserId: 9, tagIds: [4, 99] }), error => error.code === "TASK_TAG_NOT_FOUND" && error.statusCode === 404);
  assert.equal(calls.some(([name]) => name === "listOwned"), false);
});

test("task listing rejects invalid and excessive tag filters", async () => {
  const { service } = setup();
  await assert.rejects(service.list({ collectionId: 7, ownerUserId: 9, tagIds: "x" }), error => error.code === "VALIDATION_ERROR");
  await assert.rejects(service.list({ collectionId: 7, ownerUserId: 9, tagIds: Array.from({ length: 21 }, (_, index) => index + 1) }), error => error.code === "TASK_TAG_FILTER_LIMIT");
});

test("task creation validates category and task type ownership before persistence", async () => {
  const { service, calls } = setup();
  const result = await service.create({ collectionId: 7, ownerUserId: 9, input: { title: "  Prepare   report ", categoryId: 3, taskTypeId: 4, priority: "HIGH", dueAt: "2027-01-02" } });
  assert.equal(result.title, "Prepare report");
  assert.deepEqual(calls.filter(([name]) => ["findActiveCategory", "findActiveTaskType"].includes(name)).map(([name]) => name), ["findActiveCategory", "findActiveTaskType"]);
  assert.equal(calls.at(-1)[0], "create");
  assert.equal(calls.at(-1)[1].createdByUserId, 9);
});

test("task creation rejects an invalid title before persistence", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.create({ collectionId: 7, ownerUserId: 9, input: { title: " ", categoryId: 3 } }), error => error.statusCode === 400);
  assert.equal(calls.some(([name]) => name === "create"), false);
});

test("task creation rejects a category outside the collection", async () => {
  const { service } = setup({ async findActiveCategory() { return null; } });
  await assert.rejects(service.create({ collectionId: 7, ownerUserId: 9, input: { title: "Task", categoryId: 3 } }), error => error.code === "TASK_CATEGORY_NOT_FOUND");
});

test("task details are scoped to an owned collection and task", async () => {
  const { service } = setup({ async findOwnedById() { return null; } });
  await assert.rejects(service.get({ collectionId: 7, taskId: 99, ownerUserId: 9 }), error => error.statusCode === 404);
});

test("task update validates a new category before updating", async () => {
  const { service, calls } = setup();
  const result = await service.update({ collectionId: 7, taskId: 11, ownerUserId: 9, input: { title: "Updated title", categoryId: 5, status: "DONE" } });
  assert.equal(result.title, "Updated title");
  assert.equal(result.status, "DONE");
  assert.deepEqual(calls.at(-1)[1].values.categoryId, 5);
});

test("task filters reject unsupported statuses and priorities", async () => {
  const { service } = setup();
  await assert.rejects(service.list({ collectionId: 7, ownerUserId: 9, status: "REMOVED" }), error => error.code === "TASK_STATUS_INVALID");
  await assert.rejects(service.list({ collectionId: 7, ownerUserId: 9, priority: "CRITICAL" }), error => error.code === "TASK_PRIORITY_INVALID");
});

test("task archive is scoped to the selected collection", async () => {
  const { service, calls } = setup();
  const result = await service.archive({ collectionId: 7, taskId: 11, ownerUserId: 9 });
  assert.equal(result.id, 11);
  assert.deepEqual(calls.at(-1), ["archiveOwned", { collectionId: 7, taskId: 11, ownerUserId: 9 }]);
});

test("task creation accepts a parent only from the same owned collection", async () => {
  const { service, calls } = setup();
  const result = await service.create({ collectionId: 7, ownerUserId: 9, input: { title: "Child task", categoryId: 3, parentTaskId: 11 } });
  assert.equal(result.title, "Child task");
  assert.ok(calls.some(([name, input]) => name === "findOwnedById" && input.taskId === 11));
  assert.equal(calls.at(-1)[1].values.parentTaskId, 11);
});

test("task update rejects a parent cycle", async () => {
  const { service } = setup({
    async findOwnedById({ taskId }) {
      if (Number(taskId) === 11) return { id: 11, parent_task_id: 12, category_id: 3, task_type_id: null, title: "Task", description: "", status: "TODO", priority: "NORMAL", source: "MANUAL", due_at: null };
      if (Number(taskId) === 12) return { id: 12, parent_task_id: 11 };
      return null;
    },
  });
  await assert.rejects(service.update({ collectionId: 7, taskId: 11, ownerUserId: 9, input: { parentTaskId: 12 } }), error => error.code === "TASK_PARENT_CYCLE" && error.statusCode === 409);
});

test("task creation rejects a parent outside the owned collection", async () => {
  const { service } = setup({ async findOwnedById() { return null; } });
  await assert.rejects(service.create({ collectionId: 7, ownerUserId: 9, input: { title: "Child", categoryId: 3, parentTaskId: 99 } }), error => error.code === "TASK_PARENT_NOT_FOUND" && error.statusCode === 404);
});


test("independent task creation does not require collection or category", async () => {
  const { service, calls } = setup();
  const result = await service.createIndependent({ ownerUserId: 9, input: { title: "Standalone task", description: "No taxonomy yet" } });
  assert.equal(result.title, "Standalone task");
  assert.deepEqual(calls.at(-1)[1], {
    collectionId: null, ownerUserId: 9, createdByUserId: 9,
    values: { title: "Standalone task", description: "No taxonomy yet", categoryId: null, domainKey: null, parentTaskId: null, taskTypeId: null, status: "TODO", priority: "NORMAL", source: "MANUAL", dueAt: null },
  });
});

test("independent task listing is owner-scoped without a collection filter", async () => {
  const { service, calls } = setup();
  const result = await service.listAll({ ownerUserId: 9, status: "TODO" });
  assert.equal(result.rows.length, 1);
  assert.deepEqual(calls.at(-1)[1], { ownerUserId: 9, limit: 20, offset: 0, search: "", status: "TODO", priority: "ALL", source: "ALL", dueDateFrom: null, dueDateTo: null, categoryId: null, tagIds: [], domainKey: null, collectionScope: "ALL", dependencyFilter: "ALL", parentTaskId: null, classificationType: null, classificationId: null });
});

test("global task listing applies domain, collection, category, hierarchy and classification filters", async () => {
  const { service, calls } = setup();
  await service.listAll({ ownerUserId: 9, collectionId: "7", categoryId: "3", domainKey: "IT", parentTaskId: "CHILDREN", classificationType: "professions", classificationId: "22" });
  const query = calls.find(([name]) => name === "listOwned")[1];
  assert.equal(query.collectionId, 7);
  assert.equal(query.categoryId, 3);
  assert.equal(query.domainKey, "it");
  assert.equal(query.parentTaskId, "CHILDREN");
  assert.equal(query.classificationType, "professions");
  assert.equal(query.classificationId, 22);
});

test("global task listing rejects invalid domain and classification types", async () => {
  const { service } = setup();
  await assert.rejects(service.listAll({ ownerUserId: 9, domainKey: "unknown" }), error => error.code === "TASK_DOMAIN_INVALID");
  await assert.rejects(service.listAll({ ownerUserId: 9, classificationType: "profession", classificationId: 1 }), error => error.code === "TASK_CLASSIFICATION_FILTER_INVALID");
});

test("global task listing supports independent/linked scope and dependency filters", async () => {
  const { service, calls } = setup();
  await service.listAll({ ownerUserId: 9, collectionScope: "independent", dependencyFilter: "has" });
  const query = calls.find(([name]) => name === "listOwned")[1];
  assert.equal(query.collectionScope, "INDEPENDENT");
  assert.equal(query.dependencyFilter, "HAS");
});

test("global task listing rejects conflicting collection scope and invalid dependency filters", async () => {
  const { service } = setup();
  await assert.rejects(service.listAll({ ownerUserId: 9, collectionId: 4, collectionScope: "INDEPENDENT" }), error => error.code === "TASK_COLLECTION_SCOPE_CONFLICT");
  await assert.rejects(service.listAll({ ownerUserId: 9, dependencyFilter: "BLOCKED" }), error => error.code === "TASK_DEPENDENCY_FILTER_INVALID");
});

test("permanent deletion is blocked when task history must be preserved", async () => {
  const { service } = setup({ async hardDeleteOwned() { return { blockedByHistory: true }; } });
  await assert.rejects(
    service.permanentlyDeleteIndependent({ taskId: 11, ownerUserId: 9 }),
    error => error.code === "TASK_HAS_HISTORY" && error.statusCode === 409,
  );
});


test("collection task archive is blocked while an AI execution is running", async () => {
  const { service, calls } = setup({ async archiveOwned(input) { calls.push(["archiveOwned", input]); return { blockedByRunningExecution: true }; } });
  await assert.rejects(service.archive({ collectionId: 7, taskId: 11, ownerUserId: 9 }), error => error.code === "TASK_EXECUTION_ALREADY_RUNNING" && error.statusCode === 409);
});

test("collection task archive is blocked while the execution queue is active", async () => {
  const { service } = setup({ async archiveOwned() { return { blockedByActiveQueue: true }; } });
  await assert.rejects(service.archive({ collectionId: 7, taskId: 11, ownerUserId: 9 }), error => error.code === "TASK_QUEUE_ACTIVE" && error.statusCode === 409);
});
