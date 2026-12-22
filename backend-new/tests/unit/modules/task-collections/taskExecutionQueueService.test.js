import test from "node:test";
import assert from "node:assert/strict";
import { createTaskExecutionQueueService } from "../../../../src/modules/task-collections/application/taskExecutionQueueService.js";

function fixture({ status = "TODO", events = [], eligible = true, executionHistory = [] } = {}) {
  const task = { id: 7, collection_id: null, status, title: "Example task" };
  const activities = events.map((event_type, index) => ({ id: index + 1, event_type }));
  const calls = [];
  const taskService = {
    async getIndependent() { return task; },
    async listAll() { return { rows: [task] }; },
    async updateIndependent({ input }) { task.status = input.status; calls.push(["status", input.status]); return task; },
    async update({ input }) { task.status = input.status; calls.push(["status", input.status]); return task; },
  };
  const activityLogService = {
    async list() { return [...activities].reverse(); },
    async create({ input }) { const item = { id: activities.length + 1, event_type: input.eventType }; activities.unshift(item); calls.push(["activity", input.eventType]); return item; },
  };
  const taskExecutionService = { async getReadiness() { return { eligible }; }, async listHistory() { return { rows: executionHistory }; } };
  return { service: createTaskExecutionQueueService({ taskService, taskExecutionService, activityLogService }), task, calls };
}

test("execution queue starts an eligible TODO task and records STARTED", async () => {
  const { service, task, calls } = fixture();
  await service.act({ taskId: 7, ownerUserId: 3, action: "START" });
  assert.equal(task.status, "IN_PROGRESS");
  assert.deepEqual(calls, [["status", "IN_PROGRESS"], ["activity", "STARTED"]]);
});

test("execution queue refuses to start a task with incomplete prerequisites", async () => {
  const { service, calls } = fixture({ eligible: false });
  await assert.rejects(service.act({ taskId: 7, ownerUserId: 3, action: "START" }), error => error.code === "TASK_EXECUTION_BLOCKED" && error.statusCode === 409);
  assert.deepEqual(calls, []);
});

test("pause and resume preserve IN_PROGRESS status and record timeline events", async () => {
  const paused = fixture({ status: "IN_PROGRESS", events: ["STARTED"] });
  await paused.service.act({ taskId: 7, ownerUserId: 3, action: "PAUSE" });
  assert.equal(paused.task.status, "IN_PROGRESS");
  assert.deepEqual(paused.calls, [["activity", "PAUSED"]]);

  const resumed = fixture({ status: "IN_PROGRESS", events: ["STARTED", "PAUSED"] });
  await resumed.service.act({ taskId: 7, ownerUserId: 3, action: "RESUME" });
  assert.equal(resumed.task.status, "IN_PROGRESS");
  assert.deepEqual(resumed.calls, [["activity", "RESUMED"]]);
});

test("completion requires a running task and records DONE plus COMPLETED", async () => {
  const { service, task, calls } = fixture({ status: "IN_PROGRESS", events: ["STARTED"], executionHistory: [{ id: 21, status: "SUCCEEDED", input_snapshot: { resourceExecutionSummary: { total: 1, succeeded: 1, failed: 0, skipped: 0 } } }] });
  await service.act({ taskId: 7, ownerUserId: 3, action: "COMPLETE" });
  assert.equal(task.status, "DONE");
  assert.deepEqual(calls, [["status", "DONE"], ["activity", "COMPLETED"]]);
});

test("completion requires a successful AI execution to review", async () => {
  const { service, calls } = fixture({ status: "IN_PROGRESS", events: ["STARTED"] });
  await assert.rejects(service.act({ taskId: 7, ownerUserId: 3, action: "COMPLETE" }), error => error.code === "TASK_COMPLETION_REQUIRES_AI_REVIEW" && error.statusCode === 409);
  assert.deepEqual(calls, []);
});

test("completion is blocked when the latest execution has failed or skipped resources", async () => {
  const { service, calls } = fixture({ status: "IN_PROGRESS", events: ["STARTED"], executionHistory: [{ id: 22, status: "SUCCEEDED", input_snapshot: { resourceExecutionSummary: { total: 2, succeeded: 1, failed: 1, skipped: 0 } } }] });
  await assert.rejects(service.act({ taskId: 7, ownerUserId: 3, action: "COMPLETE" }), error => error.code === "TASK_COMPLETION_RESOURCES_INCOMPLETE" && error.statusCode === 409);
  assert.deepEqual(calls, []);
});

test("completion is blocked when a resource execution was rejected", async () => {
  const { service, calls } = fixture({ status: "IN_PROGRESS", events: ["STARTED"], executionHistory: [{ id: 23, status: "SUCCEEDED", input_snapshot: { resourceExecutionSummary: { total: 2, succeeded: 1, rejected: 1, failed: 0, skipped: 0 } } }] });
  await assert.rejects(service.act({ taskId: 7, ownerUserId: 3, action: "COMPLETE" }), error => error.code === "TASK_COMPLETION_RESOURCES_INCOMPLETE" && error.statusCode === 409);
  assert.deepEqual(calls, []);
});

test("paused task cannot be completed until resumed", async () => {
  const { service, calls } = fixture({ status: "IN_PROGRESS", events: ["STARTED", "PAUSED"] });
  await assert.rejects(service.act({ taskId: 7, ownerUserId: 3, action: "COMPLETE" }), error => error.code === "TASK_QUEUE_INVALID_TRANSITION" && error.statusCode === 409);
  assert.deepEqual(calls, []);
});

test("execution queue cannot start a task that has been archived", async () => {
  const taskService = {
    async getIndependent() { throw Object.assign(new Error("Task was not found."), { code: "NOT_FOUND", statusCode: 404 }); },
    async listAll() { return { rows: [] }; },
  };
  const service = createTaskExecutionQueueService({
    taskService,
    taskExecutionService: { async getReadiness() { return { eligible: true }; }, async listHistory() { return { rows: [] }; } },
    activityLogService: { async list() { return []; }, async create() { throw new Error("Should not create activity for archived task."); } },
  });
  await assert.rejects(
    service.act({ taskId: 7, ownerUserId: 3, action: "START" }),
    error => error.code === "NOT_FOUND" && error.statusCode === 404,
  );
});


test("execution queue lists status groups and filters without changing task state", async () => {
  const task = { id: 7, collection_id: null, status: "IN_PROGRESS", title: "Example task" };
  const taskService = {
    async listAll() { return { rows: [task, { id: 8, collection_id: null, status: "TODO", title: "Queued task" }, { id: 9, collection_id: null, status: "BLOCKED", title: "Blocked task" }], pagination: { totalPages: 1 } }; },
  };
  const activityLogService = {
    async list({ taskId }) { return taskId === 7 ? [{ event_type: "PAUSED" }] : []; },
    async create() { throw new Error("List should not mutate the queue."); },
  };
  const service = createTaskExecutionQueueService({
    taskService,
    taskExecutionService: { async getReadiness() { return { eligible: true }; }, async listHistory() { return { rows: [] }; } },
    activityLogService,
  });
  const all = await service.list({ ownerUserId: 3 });
  assert.deepEqual(all.counts, { QUEUED: 1, RUNNING: 0, PAUSED: 1, BLOCKED: 1, COMPLETED: 0, CANCELLED: 0 });
  assert.equal(all.rows.length, 3);
  const paused = await service.list({ ownerUserId: 3, status: "PAUSED" });
  assert.equal(paused.rows.length, 1);
  assert.equal(paused.rows[0].id, 7);
  assert.equal(task.status, "IN_PROGRESS");
});


test("execution queue marks the task as failed when its latest AI execution failed", async () => {
  const service = createTaskExecutionQueueService({
    taskService: { async listAll() { return { rows: [{ id: 12, collection_id: null, status: "IN_PROGRESS", title: "AI task" }] }; } },
    taskExecutionService: { async getReadiness() { return { eligible: true }; }, async listHistory() { return { rows: [{ id: 88, status: "FAILED" }] }; } },
    activityLogService: { async list() { return [{ event_type: "STARTED" }]; }, async create() {} },
  });
  const result = await service.list({ ownerUserId: 3, status: "FAILED" });
  assert.equal(result.counts.FAILED, 1);
  assert.equal(result.rows[0].latest_execution_id, 88);
  assert.equal(result.rows[0].latest_execution_status, "FAILED");
});
