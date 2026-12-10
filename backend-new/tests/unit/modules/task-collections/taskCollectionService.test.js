import test from "node:test";
import assert from "node:assert/strict";
import { createTaskCollectionService } from "../../../../src/modules/task-collections/application/taskCollectionService.js";

function createRepository(overrides = {}) {
  const calls = [];
  const repository = {
    async listOwned(input) { calls.push(["listOwned", input]); return { count: 0, rows: [] }; },
    async findOwnedById(input) { calls.push(["findOwnedById", input]); return { id: 4, name: "My Tasks", description: "", visibility: "PRIVATE", source: "MANUAL", status: "ACTIVE" }; },
    async create(input) { calls.push(["create", input]); return { id: 5, ...input.values }; },
    async updateOwned(input) { calls.push(["updateOwned", input]); return { id: input.id, ...input.values }; },
    async archiveOwned(input) { calls.push(["archiveOwned", input]); return { id: input.id, status: "ARCHIVED" }; },
    ...overrides,
  };
  return { repository, calls };
}

test("collection list clamps pagination and scopes to the authenticated owner", async () => {
  const { repository, calls } = createRepository();
  const service = createTaskCollectionService({ repository });
  await service.list({ ownerUserId: 9, page: 0, limit: 500, search: "  plans  " });
  assert.deepEqual(calls[0], ["listOwned", { ownerUserId: 9, limit: 100, offset: 0, search: "plans", status: "ACTIVE" }]);
});

test("collection creation validates input and assigns the owner", async () => {
  const { repository, calls } = createRepository();
  const service = createTaskCollectionService({ repository });
  const result = await service.create({ ownerUserId: 9, input: { name: "  My   Tasks " } });
  assert.equal(result.id, 5);
  assert.equal(calls[0][1].ownerUserId, 9);
  assert.equal(calls[0][1].values.name, "My Tasks");
  assert.equal(calls[0][1].values.visibility, "PRIVATE");
});

test("collection creation rejects invalid names before persistence", async () => {
  const { repository, calls } = createRepository();
  const service = createTaskCollectionService({ repository });
  await assert.rejects(service.create({ ownerUserId: 9, input: { name: " " } }), error => error.statusCode === 400);
  assert.equal(calls.length, 0);
});

test("collection details are owner-scoped and return not found for another owner", async () => {
  const { repository } = createRepository({ async findOwnedById() { return null; } });
  const service = createTaskCollectionService({ repository });
  await assert.rejects(service.get({ id: 4, ownerUserId: 10 }), error => error.statusCode === 404);
});

test("collection archive uses a reversible archived status", async () => {
  const { repository, calls } = createRepository();
  const service = createTaskCollectionService({ repository });
  const result = await service.archive({ id: 4, ownerUserId: 9 });
  assert.equal(result.status, "ARCHIVED");
  assert.deepEqual(calls[0], ["archiveOwned", { id: 4, ownerUserId: 9 }]);
});
