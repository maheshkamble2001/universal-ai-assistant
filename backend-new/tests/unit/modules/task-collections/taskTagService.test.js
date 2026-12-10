import test from "node:test";
import assert from "node:assert/strict";
import { createTaskTagService } from "../../../../src/modules/task-collections/application/taskTagService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async listTags(input) { calls.push(["listTags", input]); return [{ id: 1, key: "urgent" }]; },
    async createTag(input) { calls.push(["createTag", input]); return { id: 2, ...input.values }; },
    async updateTag(input) { calls.push(["updateTag", input]); return { id: input.tagId, ...input.values }; },
    async archiveTag(input) { calls.push(["archiveTag", input]); return { id: input.tagId, archived_at: "now" }; },
    ...overrides,
  };
  return { service: createTaskTagService({ repository }), calls };
}

test("tag listing verifies collection ownership and normalizes filters", async () => {
  const { service, calls } = setup();
  const rows = await service.list({ collectionId: "7", ownerUserId: "9", search: "  bug  ", status: "ALL" });
  assert.equal(rows[0].key, "urgent");
  assert.deepEqual(calls.at(-1), ["listTags", { collectionId: 7, search: "bug", status: "ALL" }]);
});

test("tag creation validates input and assigns authenticated owner", async () => {
  const { service, calls } = setup();
  const tag = await service.create({ collectionId: 7, ownerUserId: 9, input: { name: "  Urgent  ", color: "#AABBCC" } });
  assert.equal(tag.key, "urgent");
  assert.deepEqual(calls.at(-1)[1], {
    collectionId: 7, ownerUserId: 9,
    values: { name: "Urgent", key: "urgent", color: "#aabbcc", description: "" },
  });
});

test("tag creation rejects invalid input before persistence", async () => {
  const { service, calls } = setup();
  await assert.rejects(service.create({ collectionId: 7, ownerUserId: 9, input: { name: "x" } }), error => error.statusCode === 400);
  assert.equal(calls.some(([name]) => name === "createTag"), false);
});

test("tag operations are restricted to owned collections", async () => {
  const { service } = setup({ async findOwnedCollection() { return null; } });
  await assert.rejects(service.list({ collectionId: 7, ownerUserId: 10 }), error => error.statusCode === 404);
});

test("tag update reports missing tags", async () => {
  const { service } = setup({ async updateTag() { return null; } });
  await assert.rejects(service.update({ collectionId: 7, tagId: 5, ownerUserId: 9, input: { name: "Urgent" } }), error => error.statusCode === 404);
});

test("tag archive is collection scoped and soft-delete oriented", async () => {
  const { service, calls } = setup();
  const result = await service.archive({ collectionId: 7, tagId: 5, ownerUserId: 9 });
  assert.equal(result.archived_at, "now");
  assert.deepEqual(calls.at(-1), ["archiveTag", { collectionId: 7, tagId: 5 }]);
});

test("duplicate tag keys become a conflict response", async () => {
  const { service } = setup({
    async createTag() { throw Object.assign(new Error("duplicate"), { original: { code: "23505" } }); },
  });
  await assert.rejects(service.create({ collectionId: 7, ownerUserId: 9, input: { name: "Urgent" } }), error => error.statusCode === 409 && error.code === "TASK_TAG_CONFLICT");
});
