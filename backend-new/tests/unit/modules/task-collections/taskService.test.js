import test from "node:test";
import assert from "node:assert/strict";
import { createTaskService } from "../../../../src/modules/task-collections/application/taskService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async findActiveCategory(input) { calls.push(["findActiveCategory", input]); return { id: input.categoryId }; },
    async findActiveTaskType(input) { calls.push(["findActiveTaskType", input]); return { id: input.taskTypeId }; },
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
  assert.deepEqual(calls.at(-1)[1], { collectionId: 7, ownerUserId: 9, limit: 100, offset: 0, search: "", status: "TODO", priority: "HIGH", categoryId: null });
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
