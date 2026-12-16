import test from "node:test";
import assert from "node:assert/strict";
import { createTaskDependencyService } from "../../../../src/modules/task-collections/application/taskDependencyService.js";

function setup(overrides = {}) {
  const calls = [];
  const tasks = new Map([[10,{id:10,collection_id:2}],[11,{id:11,collection_id:2}],[12,{id:12,collection_id:8}],[13,{id:13,collection_id:null}]]);
  const repository = {
    async findOwnedCollection(input) { calls.push(["findOwnedCollection",input]); return { id: input.collectionId, name: "Collection" }; },
    async listGraph(input) { calls.push(["listGraph",input]); return overrides.listGraph ? overrides.listGraph(input) : { nodes: [{id:10,title:"A"},{id:11,title:"B"},{id:12,title:"C"}], edges: [{id:1,task_id:11,depends_on_task_id:10,dependency_type:"BLOCKS"},{id:2,task_id:12,depends_on_task_id:11,dependency_type:"BLOCKS"}] }; },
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

test("builds dependency graph and prerequisite-first execution order for a collection", async () => {
  const { service, calls } = setup();
  const graph = await service.graph({ scope: "COLLECTION", collectionId: 2, ownerUserId: 7 });
  assert.deepEqual(graph.executionOrder.map(task => task.id), [10,11,12]);
  assert.equal(graph.hasBlockingCycle, false);
  assert.deepEqual(calls.find(([name]) => name === "listGraph")[1], { ownerUserId: 7, scope: "COLLECTION", collectionId: 2 });
});
test("reports blocking cycles rather than returning a misleading execution order", async () => {
  const { service } = setup({ listGraph() { return { nodes: [{id:10},{id:11}], edges: [{task_id:11,depends_on_task_id:10,dependency_type:"BLOCKS"},{task_id:10,depends_on_task_id:11,dependency_type:"BLOCKS"}] }; } });
  const graph = await service.graph({ ownerUserId: 7 });
  assert.equal(graph.hasBlockingCycle, true);
  assert.deepEqual(graph.cycleTaskIds, [10,11]);
});
test("does not include RELATES_TO or DUPLICATES edges in execution order", async () => {
  const { service } = setup({ listGraph() { return { nodes: [{id:10},{id:11}], edges: [{task_id:11,depends_on_task_id:10,dependency_type:"RELATES_TO"}] }; } });
  const graph = await service.graph({ ownerUserId: 7 });
  assert.deepEqual(graph.executionOrder.map(task => task.id), [10,11]);
});
test("rejects unknown dependency graph scopes", async () => {
  const { service } = setup();
  await assert.rejects(service.graph({ scope: "INVALID", ownerUserId: 7 }), error => error.code === "TASK_DEPENDENCY_GRAPH_SCOPE_INVALID");
});

test("identifies the first unfinished task whose BLOCKS prerequisites are DONE", async () => {
  const { service } = setup({ listGraph() { return {
    nodes: [{id:10,title:"First",status:"DONE"},{id:11,title:"Second",status:"TODO"},{id:12,title:"Third",status:"TODO"}],
    edges: [{id:1,task_id:11,depends_on_task_id:10,dependency_type:"BLOCKS"},{id:2,task_id:12,depends_on_task_id:11,dependency_type:"BLOCKS"}],
  }; } });
  const graph = await service.graph({ ownerUserId: 7 });
  assert.equal(graph.nextEligibleTask.id, 11);
  assert.deepEqual(graph.eligibleTasks.map(task => task.id), [11]);
});
test("does not suggest a next eligible task when the blocking graph contains a cycle", async () => {
  const { service } = setup({ listGraph() { return {
    nodes: [{id:10,title:"A",status:"TODO"},{id:11,title:"B",status:"TODO"}],
    edges: [{task_id:11,depends_on_task_id:10,dependency_type:"BLOCKS"},{task_id:10,depends_on_task_id:11,dependency_type:"BLOCKS"}],
  }; } });
  const graph = await service.graph({ ownerUserId: 7 });
  assert.equal(graph.nextEligibleTask, null);
});
