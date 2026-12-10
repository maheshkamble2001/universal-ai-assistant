import test from "node:test";
import assert from "node:assert/strict";
import { createTaskTagAssignmentService } from "../../../../src/modules/task-collections/application/taskTagAssignmentService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async findOwnedTask(input) { calls.push(["findOwnedTask", input]); return { id: input.taskId }; },
    async findActiveTag(input) { calls.push(["findActiveTag", input]); return { id: input.tagId }; },
    async listTaskTags(input) { calls.push(["listTaskTags", input]); return [{ id: 3, name: "Urgent" }]; },
    async assign(input) { calls.push(["assign", input]); return { id: 1 }; },
    async unassign(input) { calls.push(["unassign", input]); return true; },
    ...overrides,
  };
  return { service: createTaskTagAssignmentService({ repository }), calls };
}

test("lists tags only after collection and task ownership checks", async () => {
  const { service, calls } = setup();
  const result = await service.list({ collectionId: "4", taskId: "8", ownerUserId: "2" });
  assert.equal(result[0].name, "Urgent");
  assert.deepEqual(calls.map(call => call[0]), ["findOwnedCollection", "findOwnedTask", "listTaskTags"]);
});

test("assigns a tag after verifying it is active and belongs to the same collection", async () => {
  const { service, calls } = setup();
  await service.assign({ collectionId: 4, taskId: 8, tagId: 3, ownerUserId: 2 });
  assert.deepEqual(calls.find(call => call[0] === "assign")[1], { collectionId: 4, taskId: 8, tagId: 3, assignedByUserId: 2 });
});

test("rejects tags from another collection or archived tags", async () => {
  const { service, calls } = setup({ async findActiveTag() { return null; } });
  await assert.rejects(service.assign({ collectionId: 4, taskId: 8, tagId: 99, ownerUserId: 2 }), error => error.statusCode === 404 && error.code === "TASK_TAG_NOT_FOUND");
  assert.equal(calls.some(call => call[0] === "assign"), false);
});

test("rejects tasks not owned by the signed-in user", async () => {
  const { service } = setup({ async findOwnedTask() { return null; } });
  await assert.rejects(service.list({ collectionId: 4, taskId: 8, ownerUserId: 9 }), error => error.statusCode === 404);
});

test("removes a task tag and returns remaining tags", async () => {
  const { service, calls } = setup();
  const result = await service.unassign({ collectionId: 4, taskId: 8, tagId: 3, ownerUserId: 2 });
  assert.equal(result[0].name, "Urgent");
  assert.ok(calls.some(call => call[0] === "unassign"));
});

test("rejects invalid identifiers", async () => {
  const { service } = setup();
  await assert.rejects(service.assign({ collectionId: 0, taskId: 8, tagId: 3, ownerUserId: 2 }), error => error.statusCode === 400);
});
