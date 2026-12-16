import test from "node:test";
import assert from "node:assert/strict";
import { createTaskUnderstandingExecutionService } from "../../../../../src/modules/task-collections/application/createTaskUnderstandingExecutionService.js";

function setup({ needsClarification = false } = {}) {
  const calls = [];
  const taskExecutionService = {
    async execute(input) { calls.push({ stage: "execute", input }); return { id: 42, status: "SUCCEEDED" }; },
    async listHistory() { return []; },
  };
  const service = createTaskUnderstandingExecutionService({
    taskExecutionService,
    taskService: {
      async getIndependent(input) {
        calls.push({ stage: "load-task", input });
        return { id: 7, title: "Build a website", description: "Create a responsive portfolio", priority: "HIGH" };
      },
    },
    taskUnderstandingAbility: {
      async understand(input) {
        calls.push({ stage: "understand", input });
        return {
          understood: true,
          analysis: {
            taskSummary: "Build a portfolio website",
            goal: "Deliver a working website",
            needsClarification,
            clarificationQuestion: needsClarification ? "Which pages are required?" : "",
          },
          userPreferences: input.userPreferences,
        };
      },
    },
  });
  return { service, calls };
}

test("understands the task before delegating to the existing execution service", async () => {
  const { service, calls } = setup();
  const result = await service.execute({
    ownerUserId: 5,
    taskId: 7,
    additionalInstructions: "Use the current design system",
    userPreferences: { outputFormat: "React + TypeScript", providerId: "groq" },
  });
  assert.equal(result.status, "SUCCEEDED");
  assert.deepEqual(calls.map(item => item.stage), ["load-task", "understand", "execute"]);
  assert.equal(calls[1].input.userPreferences.providerId, "groq");
  assert.match(calls[2].input.additionalInstructions, /AETHER TASK UNDERSTANDING/);
  assert.match(calls[2].input.additionalInstructions, /React \+ TypeScript/);
});

test("stops execution and returns the clarification question when task details are insufficient", async () => {
  const { service, calls } = setup({ needsClarification: true });
  await assert.rejects(
    service.execute({ ownerUserId: 5, taskId: 7 }),
    error => error.code === "TASK_EXECUTION_CLARIFICATION_REQUIRED"
      && error.statusCode === 409
      && error.clarificationQuestion === "Which pages are required?",
  );
  assert.deepEqual(calls.map(item => item.stage), ["load-task", "understand"]);
});

test("keeps non-execution service methods available on the wrapper", async () => {
  const { service } = setup();
  assert.deepEqual(await service.listHistory(), []);
});
