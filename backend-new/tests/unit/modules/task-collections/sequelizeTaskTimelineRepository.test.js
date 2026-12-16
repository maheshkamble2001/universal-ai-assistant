import test from "node:test";
import assert from "node:assert/strict";
import { createSequelizeTaskTimelineRepository } from "../../../../src/modules/task-collections/infrastructure/sequelizeTaskTimelineRepository.js";

test("timeline can read archived task history for its owner", async () => {
  const archivedTask = { id: 7, title: "Archived task", status: "DONE", archived_at: "2026-12-16T10:00:00.000Z" };
  let taskQuery;
  const repository = createSequelizeTaskTimelineRepository({
    Task: { async findOne(query) { taskQuery = query; return archivedTask; } },
    TaskStatusHistory: { async findAll() { return []; } },
    TaskActivityLog: { async findAll() { return []; } },
  });
  const task = await repository.findOwnedTask({ taskId: 7, ownerUserId: 3, collectionId: 2 });
  assert.equal(task.status, "DONE");
  assert.deepEqual(taskQuery.where, { id: 7, owner_user_id: 3, collection_id: 2 });
});
