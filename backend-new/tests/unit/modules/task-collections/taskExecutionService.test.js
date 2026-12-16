import test from "node:test";
import assert from "node:assert/strict";
import { createTaskExecutionService } from "../../../../src/modules/task-collections/application/taskExecutionService.js";

function setup({ taskStatus = "TODO", prerequisiteStatus = "TODO", dependencies = [{ id: 1, depends_on_task_id: 20 }], previousHistoryStatus = "FAILED", runningExecution = false } = {}) {
  const calls = [];
  const Task = {
    async findAll(input) {
      calls.push(["Task.findAll", input]);
      return dependencies.map(edge => ({ id: edge.depends_on_task_id, title: "Prerequisite", status: prerequisiteStatus, priority: "NORMAL", collection_id: 4 }));
    },
  };
  const TaskDependency = { async findAll(input) { calls.push(["TaskDependency.findAll", input]); return dependencies; } };
  const TaskExecutionPrompt = { async findOne() { return { id: 5, name: "Prompt", version: 1, execution_mode: "EXECUTE", prompt_template: "Do {{task.title}}" }; } };
  const historyRows = new Map([[44, { id: 44, owner_user_id: 7, task_id: 10, prompt_id: 5, status: previousHistoryStatus, input_snapshot: { additionalInstructions: "Preserve the original instruction." } }]]);\n  if (runningExecution) historyRows.set(45, { id: 45, owner_user_id: 7, task_id: 10, status: "RUNNING" });
  const TaskExecutionHistory = { async create(input) { calls.push(["History.create", input]); const row = { id: 9, ...input, async update(changes) { Object.assign(this, changes); } }; historyRows.set(9, row); return row; }, async findOne({ where }) { if (where.status === "RUNNING") return [...historyRows.values()].find(row => row.owner_user_id === where.owner_user_id && row.task_id === where.task_id && row.status === "RUNNING") || null; const row = historyRows.get(Number(where.id)); return row?.owner_user_id === where.owner_user_id ? row : null; }, async findAndCountAll() { return { count: 0, rows: [] }; } };
  const taskService = { async getIndependent() { return { id: 10, title: "Current task", description: "", status: taskStatus, priority: "NORMAL" }; } };
  const mainAIService = { async generate() { calls.push(["AI.generate"]); return { text: "Completed work product." }; } };
  const service = createTaskExecutionService({ Task, TaskDependency, TaskExecutionPrompt, TaskExecutionHistory, taskService, mainAIService });
  return { service, calls };
}

test("execution readiness is false while a BLOCKS prerequisite is unfinished", async () => {
  const { service } = setup({ prerequisiteStatus: "IN_PROGRESS" });
  const readiness = await service.getReadiness({ ownerUserId: 7, taskId: 10 });
  assert.equal(readiness.eligible, false);
  assert.equal(readiness.blockers.length, 1);
  assert.equal(readiness.blockers[0].taskId, 20);
  assert.equal(readiness.blockers[0].reason, "PREREQUISITE_NOT_DONE");
});

test("execution readiness becomes true when all BLOCKS prerequisites are DONE", async () => {
  const { service } = setup({ prerequisiteStatus: "DONE" });
  const readiness = await service.getReadiness({ ownerUserId: 7, taskId: 10 });
  assert.equal(readiness.eligible, true);
  assert.equal(readiness.blockers.length, 0);
});

test("retry creates a new execution using the original task, prompt and instructions", async () => {
  const { service, calls } = setup({ prerequisiteStatus: "DONE" });
  const result = await service.retryExecution({ ownerUserId: 7, executionId: 44, requestId: "retry-request" });
  assert.equal(result.status, "SUCCEEDED");
  const created = calls.find(([name]) => name === "History.create")[1];
  assert.equal(created.task_id, 10);
  assert.equal(created.prompt_id, 5);
  assert.equal(created.input_snapshot.additionalInstructions, "Preserve the original instruction.");
  assert.equal(calls.some(([name]) => name === "AI.generate"), true);
});

test("retry rejects executions that did not fail", async () => {
  const { service, calls } = setup({ previousHistoryStatus: "SUCCEEDED", prerequisiteStatus: "DONE" });
  await assert.rejects(service.retryExecution({ ownerUserId: 7, executionId: 44 }), error => error.code === "TASK_EXECUTION_NOT_RETRYABLE" && error.statusCode === 409);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});

test("AI execution is rejected before history or AI calls when prerequisites are unfinished", async () => {
  const { service, calls } = setup({ prerequisiteStatus: "TODO" });
  await assert.rejects(service.execute({ ownerUserId: 7, taskId: 10, promptId: 5 }), error => error.code === "TASK_EXECUTION_BLOCKED" && error.statusCode === 409);
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});
\n\ntest("execution rejects a second run while the same task already has a RUNNING history record", async () => {\n  const { service, calls } = setup({ prerequisiteStatus: "DONE", runningExecution: true });\n  await assert.rejects(service.execute({ ownerUserId: 7, taskId: 10, promptId: 5 }), error => error.code === "TASK_EXECUTION_ALREADY_RUNNING" && error.statusCode === 409);\n  assert.equal(calls.some(([name]) => name === "History.create"), false);\n  assert.equal(calls.some(([name]) => name === "AI.generate"), false);\n});\n