import test from "node:test";
import assert from "node:assert/strict";
import { createSequelizeTaskRepository } from "../../../../src/modules/task-collections/infrastructure/sequelizeTaskRepository.js";

function setup() {
  const calls = [];
  const transaction = { id: "task-lifecycle-transaction" };
  const row = {
    id: 41,
    collection_id: 7,
    async update(values, options) { calls.push(["task.update", values, options]); Object.assign(this, values); },
    async destroy(options) { calls.push(["task.destroy", options]); },
  };
  const Task = {
    sequelize: {
      async transaction(callback) { calls.push(["transaction.begin"]); const result = await callback(transaction); calls.push(["transaction.commit"]); return result; },
    },
    async findOne(options) { calls.push(["Task.findOne", options]); return row; },
    async count(options) { calls.push(["Task.count", options]); return 0; },
  };
  const TaskClassificationLink = {
    async update(values, options) { calls.push(["links.update", values, options]); return [2]; },
    async destroy(options) { calls.push(["links.destroy", options]); return 2; },
  };
  const TaskResourceAssignment = {
    async update(values, options) { calls.push(["resources.update", values, options]); return [3]; },
    async destroy(options) { calls.push(["resources.destroy", options]); return 3; },
  };
  const TaskAssignment = {
    async update(values, options) { calls.push(["assignments.update", values, options]); return [1]; },
    async destroy(options) { calls.push(["assignments.destroy", options]); return 1; },
  };
  const TaskDependency = {
    async update(values, options) { calls.push(["dependencies.update", values, options]); return [2]; },
    async destroy(options) { calls.push(["dependencies.destroy", options]); return 2; },
  };
  const TaskActivityLog = {
    async count(options) { calls.push(["activity.count", options]); return 0; },
    async findOne(options) { calls.push(["activity.findOne", options]); return null; },
  };
  const TaskExecutionHistory = {
    async findOne(options) { calls.push(["execution.findOne", options]); return null; },
    async count(options) { calls.push(["execution.count", options]); return 0; },
  };
  const TaskTagAssignment = { async destroy(options) { calls.push(["tags.destroy", options]); return 0; } };
  const repository = createSequelizeTaskRepository({
    TaskCollection: {}, TaskCategory: {}, TaskType: {}, Task, TaskTag: {}, TaskTagAssignment, TaskClassificationLink, TaskResourceAssignment, TaskAssignment, TaskDependency, TaskActivityLog, TaskExecutionHistory,
  });
  return { repository, calls, transaction, row };
}

test("archiving a task archives its active classification links in the same transaction", async () => {
  const { repository, calls, transaction } = setup();
  const archived = await repository.archiveOwned({ collectionId: 7, taskId: 41, ownerUserId: 9 });

  assert.equal(archived.archived_at !== null, true);
  const linkUpdate = calls.find(([name]) => name === "links.update");
  assert.ok(linkUpdate);
  assert.equal(linkUpdate[1].archived_at, archived.archived_at);
  assert.deepEqual(linkUpdate[2].where, { task_id: 41, collection_id: 7, archived_at: null });
  assert.equal(linkUpdate[2].transaction, transaction);
  assert.equal(calls.find(([name]) => name === "task.update")[2].transaction, transaction);
  const resourceUpdate = calls.find(([name]) => name === "resources.update");
  assert.ok(resourceUpdate);
  assert.deepEqual(resourceUpdate[1], { status: "ARCHIVED", is_primary: false, archived_at: archived.archived_at, updated_at: archived.archived_at });
  assert.deepEqual(resourceUpdate[2].where, { task_id: 41, status: "ACTIVE", archived_at: null });
  assert.equal(resourceUpdate[2].transaction, transaction);
  const assignmentUpdate = calls.find(([name]) => name === "assignments.update");
  assert.ok(assignmentUpdate);
  assert.deepEqual(assignmentUpdate[1], { status: "ARCHIVED", archived_at: archived.archived_at });
  assert.deepEqual(assignmentUpdate[2].where, { task_id: 41, status: "ACTIVE", archived_at: null });
  assert.equal(assignmentUpdate[2].transaction, transaction);
  const dependencyUpdate = calls.find(([name]) => name === "dependencies.update");
  assert.ok(dependencyUpdate);
  assert.deepEqual(dependencyUpdate[1], { archived_at: archived.archived_at });
  const dependencyOrKey = Object.getOwnPropertySymbols(dependencyUpdate[2].where)[0];
  assert.deepEqual(dependencyUpdate[2].where[dependencyOrKey], [{ task_id: 41 }, { depends_on_task_id: 41 }]);
  assert.equal(dependencyUpdate[2].where.archived_at, null);
  assert.equal(dependencyUpdate[2].transaction, transaction);
});

test("permanently deleting a task removes its classification links in the same transaction", async () => {
  const { repository, calls, transaction } = setup();
  const result = await repository.hardDeleteOwned({ taskId: 41, ownerUserId: 9 });

  assert.deepEqual(result, { id: 41, deleted: true });
  const linkDelete = calls.find(([name]) => name === "links.destroy");
  assert.ok(linkDelete);
  assert.deepEqual(linkDelete[1].where, { task_id: 41, collection_id: 7 });
  assert.equal(linkDelete[1].transaction, transaction);
  assert.equal(calls.find(([name]) => name === "task.destroy")[1].transaction, transaction);
  const resourceDelete = calls.find(([name]) => name === "resources.destroy");
  assert.ok(resourceDelete);
  assert.deepEqual(resourceDelete[1].where, { task_id: 41, owner_user_id: 9 });
  assert.equal(resourceDelete[1].transaction, transaction);
  assert.deepEqual(calls.find(([name]) => name === "assignments.destroy")[1].where, { task_id: 41 });
  assert.equal(calls.find(([name]) => name === "assignments.destroy")[1].transaction, transaction);
  assert.equal(calls.find(([name]) => name === "dependencies.destroy")[1].transaction, transaction);
});

test("permanent deletion is blocked when task activity history exists", async () => {
  // The history model is optional in isolated repositories; runtime supplies it.
  const guardedRepository = createSequelizeTaskRepository({
    TaskCollection: {}, TaskCategory: {}, TaskType: {},
    Task: {
      sequelize: { async transaction(callback) { return callback({}); } },
      async findOne() { return { id: 41, collection_id: 7 }; },
      async count() { return 0; },
    },
    TaskTag: {}, TaskTagAssignment: { async destroy() {} },
    TaskActivityLog: { async count() { return 1; } },
  });
  const result = await guardedRepository.hardDeleteOwned({ taskId: 41, ownerUserId: 9 });
  assert.deepEqual(result, { blockedByHistory: true });
});

test("archiving is blocked while an AI execution is RUNNING", async () => {
  const TaskExecutionHistory = {
    async findOne(options) { assert.equal(options.where.status, "RUNNING"); return { id: 88, status: "RUNNING" }; },
  };
  const repository = createSequelizeTaskRepository({
    TaskCollection: {}, TaskCategory: {}, TaskType: {},
    Task: {
      sequelize: { async transaction(callback) { return callback({}); } },
      async findOne() { return { id: 41, collection_id: 7 }; },
    },
    TaskTag: {}, TaskTagAssignment: { async destroy() {} },
    TaskClassificationLink: {}, TaskResourceAssignment: {}, TaskAssignment: {}, TaskDependency: {},
    TaskExecutionHistory,
  });
  const result = await repository.archiveOwned({ taskId: 41, ownerUserId: 9 });
  assert.deepEqual(result, { blockedByRunningExecution: true });
});

test("archiving is blocked while the Execution Queue latest event is STARTED or RESUMED", async () => {
  const TaskActivityLog = {
    async findOne(options) {
      assert.deepEqual(options.order, [["occurred_at", "DESC"], ["id", "DESC"]]);
      return { event_type: "RESUMED" };
    },
  };
  const repository = createSequelizeTaskRepository({
    TaskCollection: {}, TaskCategory: {}, TaskType: {},
    Task: {
      sequelize: { async transaction(callback) { return callback({}); } },
      async findOne() { return { id: 41, collection_id: 7 }; },
    },
    TaskTag: {}, TaskTagAssignment: { async destroy() {} },
    TaskActivityLog,
  });
  const result = await repository.archiveOwned({ taskId: 41, ownerUserId: 9 });
  assert.deepEqual(result, { blockedByActiveQueue: true });
});
