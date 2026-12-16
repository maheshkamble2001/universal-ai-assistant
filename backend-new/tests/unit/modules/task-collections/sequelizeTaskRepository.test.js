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
  const TaskTagAssignment = { async destroy(options) { calls.push(["tags.destroy", options]); return 0; } };
  const repository = createSequelizeTaskRepository({
    TaskCollection: {}, TaskCategory: {}, TaskType: {}, Task, TaskTag: {}, TaskTagAssignment, TaskClassificationLink,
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
});
