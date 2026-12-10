import test from "node:test";
import assert from "node:assert/strict";
import { createTaskTaxonomyService } from "../../../../src/modules/task-collections/application/taskTaxonomyService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async ensureBuiltInCategories(input) { calls.push(["ensureBuiltInCategories", input]); },
    async listCategories(input) { calls.push(["listCategories", input]); return [{ id: 1, key: "technical" }]; },
    async createCategory(input) { calls.push(["createCategory", input]); return { id: 2, ...input.values }; },
    async updateCategory(input) { calls.push(["updateCategory", input]); return { id: input.categoryId, ...input.values }; },
    async archiveCategory(input) { calls.push(["archiveCategory", input]); return { id: input.categoryId, status: "ARCHIVED" }; },
    async findActiveCategory(input) { calls.push(["findActiveCategory", input]); return { id: input.categoryId }; },
    async listTaskTypes(input) { calls.push(["listTaskTypes", input]); return [{ id: 3, key: "bug-fix" }]; },
    async createTaskType(input) { calls.push(["createTaskType", input]); return { id: 4, ...input.values }; },
    async updateTaskType(input) { calls.push(["updateTaskType", input]); return { id: input.taskTypeId, ...input.values }; },
    async archiveTaskType(input) { calls.push(["archiveTaskType", input]); return { id: input.taskTypeId, status: "ARCHIVED" }; },
    ...overrides,
  };
  return { service: createTaskTaxonomyService({ repository }), calls };
}

test("category listing verifies ownership and seeds built-in categories", async () => {
  const { service, calls } = setup();
  const rows = await service.listCategories({ collectionId: 7, ownerUserId: 9 });
  assert.equal(rows[0].key, "technical");
  assert.deepEqual(calls.slice(0, 3), [
    ["findOwnedCollection", { collectionId: 7, ownerUserId: 9 }],
    ["ensureBuiltInCategories", { collectionId: 7 }],
    ["listCategories", { collectionId: 7, search: "", status: "ACTIVE" }],
  ]);
});

test("category creation validates and persists a custom category", async () => {
  const { service, calls } = setup();
  const result = await service.createCategory({ collectionId: 7, ownerUserId: 9, input: { name: "  Client Success " } });
  assert.equal(result.name, "Client Success");
  assert.equal(result.key, "client-success");
  assert.equal(calls.at(-1)[0], "createCategory");
});

test("category access is scoped to an owned collection", async () => {
  const { service } = setup({ async findOwnedCollection() { return null; } });
  await assert.rejects(service.listCategories({ collectionId: 7, ownerUserId: 10 }), error => error.statusCode === 404);
});

test("built-in categories cannot be updated or archived", async () => {
  const { service } = setup({
    async updateCategory() { return null; },
    async archiveCategory() { return null; },
  });
  await assert.rejects(service.updateCategory({ collectionId: 7, categoryId: 1, ownerUserId: 9, input: { name: "Rename" } }), error => error.statusCode === 404);
  await assert.rejects(service.archiveCategory({ collectionId: 7, categoryId: 1, ownerUserId: 9 }), error => error.statusCode === 404);
});

test("task types require a category inside the same collection", async () => {
  const { service, calls } = setup();
  const rows = await service.listTaskTypes({ collectionId: 7, categoryId: 2, ownerUserId: 9 });
  assert.equal(rows[0].key, "bug-fix");
  assert.deepEqual(calls.slice(0, 2), [
    ["findOwnedCollection", { collectionId: 7, ownerUserId: 9 }],
    ["findActiveCategory", { collectionId: 7, categoryId: 2 }],
  ]);
});

test("task type creation validates and persists within its category", async () => {
  const { service, calls } = setup();
  const result = await service.createTaskType({ collectionId: 7, categoryId: 2, ownerUserId: 9, input: { name: "Bug Fix" } });
  assert.equal(result.key, "bug-fix");
  assert.deepEqual(calls.at(-1)[1], { collectionId: 7, categoryId: 2, values: { name: "Bug Fix", key: "bug-fix", description: "" } });
});

test("task type creation rejects invalid input before persistence", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.createTaskType({ collectionId: 7, categoryId: 2, ownerUserId: 9, input: { name: " " } }), error => error.statusCode === 400);
  assert.equal(calls.some(([name]) => name === "createTaskType"), false);
});
