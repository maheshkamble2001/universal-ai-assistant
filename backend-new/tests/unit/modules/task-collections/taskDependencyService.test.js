import test from "node:test";
import assert from "node:assert/strict";
import { createTaskDependencyService } from "../../../../src/modules/task-collections/application/taskDependencyService.js";

function setup(overrides = {}) {
  const calls = [];
  const tasks = new Map([[10,{id:10,collection_id:2}],[11,{id:11,collection_id:2}],[12,{id:12,collection_id:8}],[13,{id:13,collection_id:null}]]);
  const repository = {
    async findOwnedTask(input) { calls.push(["findOwnedTask",input]); return overrides.findOwnedTask ? overrides.findOwnedTask(input) : tasks.get(input.taskId) || null; },
    async list(input) { calls.push(["list",input]); return [{ id: 4 }]; },
    async listBlockingEdges(input) { calls.push(["listBlockingEdges",input]); return overrides.listBlockingEdges ? overrides.listBlockingEdges(input) : []; },
    async create(input) { calls.push(["create",input]); return { id: 4, ...input }; },
    async archive(input) { calls.push(["archive",input]); return true; },
  };
  return { service: createTaskDependencyService({ repository }), calls };
}

test("creates a dependency between owned tasks in the same collection", async () => {
  const { service, calls } = setup();
  const rows = await service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11 } });
  assert.equal(rows.length, 1);
  assert.deepEqual(calls.find(([name]) => name === "create")[1], { collectionId: 2, taskId: 10, dependsOnTaskId: 11, dependencyType: "BLOCKS", createdByUserId: 7 });
});

test("allows independent tasks and cross-collection task relationships", async () => {
  const { service, calls } = setup();
  await service.create({ taskId: 13, ownerUserId: 7, input: { dependsOnTaskId: 12, dependencyType: "RELATES_TO" } });
  assert.equal(calls.find(([name]) => name === "create")[1].collectionId, null);
});

test("rejects self-dependencies and tasks not owned by the actor", async () => {
  const { service } = setup({ findOwnedTask(input) { return input.taskId === 10 ? { id: 10, collection_id: 2 } : null; } });
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 10 } }), error => error.code === "TASK_DEPENDENCY_SELF_REFERENCE");
  await assert.rejects(service.create({ collectionId: 2, taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 99 } }), error => error.code === "NOT_FOUND");
});

test("rejects a collection route when the source task belongs to another collection", async () => {
  const { service } = setup();
  await assert.rejects(service.list({ collectionId: 999, taskId: 10, ownerUserId: 7 }), error => error.code === "NOT_FOUND");
});

test("rejects a blocking dependency that would create a cycle across collections", async () => {
  const { service } = setup({ listBlockingEdges() { return [{ task_id: 12, depends_on_task_id: 10 }]; } });
  await assert.rejects(service.create({ taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 12, dependencyType: "BLOCKS" } }), error => error.code === "TASK_DEPENDENCY_CYCLE");
});

test("allows non-blocking related-task links without treating them as dependency cycles", async () => {
  const { service, calls } = setup({ listBlockingEdges() { return [{ task_id: 11, depends_on_task_id: 10 }]; } });
  await service.create({ taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11, dependencyType: "RELATES_TO" } });
  assert.equal(calls.some(([name]) => name === "listBlockingEdges"), false);
});

test("rejects unsupported dependency types", async () => {
  const { service } = setup();
  await assert.rejects(service.create({ taskId: 10, ownerUserId: 7, input: { dependsOnTaskId: 11, dependencyType: "PARENT_OF" } }), error => error.code === "TASK_DEPENDENCY_TYPE_INVALID");
});

test("archives a dependency after verifying task ownership", async () => {
  const { service, calls } = setup();
  const rows = await service.archive({ collectionId: 2, taskId: 10, dependencyId: 4, ownerUserId: 7 });
  assert.equal(rows.length, 1);
  assert.deepEqual(calls.find(([name]) => name === "archive")[1], { taskId: 10, dependencyId: 4 });
});


test("lists both dependency directions with the authenticated owner scope", async () => {
  const { service, calls } = setup();
  await service.list({ taskId: 10, ownerUserId: 7 });
  assert.deepEqual(calls.find(([name]) => name === "list")[1], { taskId: 10, ownerUserId: 7 });
});
