import test from "node:test";
import assert from "node:assert/strict";
import { createTaskDependencyService } from "../../../../src/modules/task-collections/application/taskDependencyService.js";

function setup(overrides = {}) {
  const calls = [];
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection", input]); return { id: input.collectionId }; },
    async findOwnedTask(input) { calls.push(["findOwnedTask", input]); return { id: input.taskId }; },
    async list(input) { calls.push(["list", input]); return [{ id: 4 }]; },
    async listBlockingEdges(input) { calls.push(["listBlockingEdges", input]); return []; },
    async create(input) { calls.push(["create", input]); return { id: 4, ...input }; },
    async archive(input) { calls.push(["archive", input]); return true; },
    ...overrides,
  };
  return { service: createTaskDependencyService({ repository }), calls };
}

test("creates a blocking dependency after validating both owned tasks", async () => {
  const { service, calls } = setup();
  const rows = await service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11 } });
  assert.equal(rows.length, 1);
  assert.deepEqual(calls.find(([name]) => name === "create")[1], { collectionId: 2, taskId: 10, dependsOnTaskId: 11, dependencyType: "BLOCKS", createdByUserId: 7 });
});

test("rejects self-dependencies and targets outside the owned collection", async () => {
  const { service } = setup({ async findOwnedTask(input) { return input.taskId === 10 ? { id: 10 } : null; } });
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 10 } }), error => error.code === "TASK_DEPENDENCY_SELF_REFERENCE");
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 99 } }), error => error.code === "TASK_DEPENDENCY_TARGET_NOT_FOUND");
});

test("rejects a blocking dependency that would create a cycle", async () => {
  const { service } = setup({ async listBlockingEdges() { return [{ task_id: 11, depends_on_task_id: 12 }, { task_id: 12, depends_on_task_id: 10 }]; } });
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11, dependencyType: "BLOCKS" } }), error => error.code === "TASK_DEPENDENCY_CYCLE");
});

test("allows non-blocking related-task links without treating them as dependency cycles", async () => {
  const { service, calls } = setup({ async listBlockingEdges() { return [{ task_id: 11, depends_on_task_id: 10 }]; } });
  await service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11, dependencyType: "RELATES_TO" } });
  assert.equal(calls.some(([name]) => name === "listBlockingEdges"), false);
});

test("rejects unsupported dependency types", async () => {
  const { service } = setup();
  await assert.rejects(
    service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11, dependencyType: "PARENT_OF" } }),
    error => error.code === "TASK_DEPENDENCY_TYPE_INVALID"
  );
});

test("archives a dependency after verifying task ownership", async () => {
  const { service, calls } = setup();
  const rows = await service.archive({ collectionId: 2, taskId: 10, dependencyId: 4, ownerUserId: 7 });
  assert.equal(rows.length, 1);
  assert.deepEqual(calls.find(([name]) => name === "archive")[1], { collectionId: 2, taskId: 10, dependencyId: 4 });
});
