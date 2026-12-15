import test from "node:test";
import assert from "node:assert/strict";
import { createTaskAssignmentService } from "../../../../src/modules/task-collections/application/taskAssignmentService.js";

function setup({ activeUser = true, overrides = {} } = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async findOwnedTask(input) { calls.push(["findOwnedTask", input]); return { id: input.taskId }; },
    async list(input) { calls.push(["list", input]); return [{ id: 5 }]; },
    async create(input) { calls.push(["create", input]); },
    async archive(input) { calls.push(["archive", input]); return true; },
    ...overrides,
  };
  const userDirectory = { async findActiveById(id) { calls.push(["findActiveById", id]); return activeUser ? { id, is_active: 1 } : null; } };
  return { service: createTaskAssignmentService({ repository, userDirectory }), calls };
}

test("creates an assignment only after confirming an active directory user", async () => {
  const { service, calls } = setup();
  const rows = await service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { assigneeUserId: 8, assignmentRole: "REVIEWER" } });
  assert.equal(rows.length, 1);
  assert.deepEqual(calls.find(([name]) => name === "create")[1], { collectionId: 2, taskId: 10, assigneeUserId: 8, assignmentRole: "REVIEWER", assignedByUserId: 7 });
  assert.equal(calls.some(([name]) => name === "findActiveById"), true);
});

test("rejects missing or inactive assignees", async () => {
  const { service } = setup({ activeUser: false });
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { assigneeUserId: 8 } }), error => error.code === "TASK_ASSIGNEE_UNAVAILABLE" && error.statusCode === 404);
});

test("rejects unsupported assignment roles", async () => {
  const { service } = setup();
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { assigneeUserId: 8, assignmentRole: "SUPERUSER" } }), error => error.code === "TASK_ASSIGNMENT_ROLE_INVALID");
});

test("requires the active-user directory dependency", () => {
  const repository = { findOwnedCollection() {}, findOwnedTask() {}, list() {}, create() {}, archive() {} };
  assert.throws(() => createTaskAssignmentService({ repository }), /active-user directory/);
});
