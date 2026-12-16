import test from "node:test";
import assert from "node:assert/strict";
import { createTaskExecutionService } from "../../../../src/modules/task-collections/application/taskExecutionService.js";

function setup({ taskStatus = "TODO", prerequisiteStatus = "TODO", dependencies = [{ id: 1, depends_on_task_id: 20 }] } = {}) {
  const calls = [];
  const Task = {
    async findAll(input) {
      calls.push(["Task.findAll", input]);
      return dependencies.map(edge => ({ id: edge.depends_on_task_id, title: "Prerequisite", status: prerequisiteStatus, priority: "NORMAL", collection_id: 4 }));
    },
  };
  const TaskDependency = { async findAll(input) { calls.push(["TaskDependency.findAll", input]); return dependencies; } };
  const TaskExecutionPrompt = { async findOne() { return { id: 5, name: "Prompt", version: 1, execution_mode: "EXECUTE", prompt_template: "Do {{task.title}}" }; } };
  const TaskExecutionHistory = { async create(input) { calls.push(["History.create", input]); return { id: 9, ...input, async update(changes) { Object.assign(this, changes); } }; }, async findAndCountAll() { return { count: 0, rows: [] }; } };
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

test("AI execution is rejected before history or AI calls when prerequisites are unfinished", async () => {
  const { service, calls } = setup({ prerequisiteStatus: "TODO" });
  await assert.rejects(service.execute({ ownerUserId: 7, taskId: 10, promptId: 5 }), error => error.code === "TASK_EXECUTION_BLOCKED" && error.statusCode === 409);
  assert.equal(calls.some(([name]) => name === "History.create"), false);
  assert.equal(calls.some(([name]) => name === "AI.generate"), false);
});
