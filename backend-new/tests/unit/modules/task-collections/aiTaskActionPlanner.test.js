import test from "node:test";
import assert from "node:assert/strict";
import { createAITaskActionPlanner } from "../../../../src/modules/task-collections/application/createAITaskActionPlanner.js";

function setup(reply, understanding = { analysis: { taskSummary: "Create or update a task", intent: "Manage a task", goal: "Complete the requested task action", needsClarification: false, clarificationQuestion: "", riskLevel: "LOW" } }) {
  const calls = [];
  const planner = createAITaskActionPlanner({
    taskUnderstandingAbility: { async understand(args) { calls.push({ type: "understand", args }); return understanding; } },
    mainAIService: { async generate(args) { calls.push({ type: "generate", args }); await args.onProgress?.({ progress: 55, stage: "Generating response" }); return { reply }; } },
    taskService: { async list(args) { calls.push({ type: "list", args }); return { rows: [{ id: 17, title: "Prepare report", status: "TODO", priority: "NORMAL" }] }; } },
    taxonomyService: { async listCategories(args) { calls.push({ type: "categories", args }); return [{ id: 4, name: "Professional", description: "Work tasks" }]; } },
    actionExecutor: { async execute(args) { calls.push({ type: "execute", args }); return { executed: true, action: args.action }; } },
  });
  return { planner, calls };
}

test("planner executes a structured CREATE using server-owned actor context", async () => {
  const { planner, calls } = setup(JSON.stringify({ action: "CREATE", taskId: null, input: { title: "Prepare proposal", categoryId: 4 } }));
  const actor = { userId: 8, roleId: 2 };
  const result = await planner.planAndExecute({ instruction: "Create a proposal task", collectionId: 3, actor });
  assert.deepEqual(result, {
    executed: true,
    action: "CREATE",
    understanding: {
      taskSummary: "Create or update a task",
      intent: "Manage a task",
      goal: "Complete the requested task action",
      needsClarification: false,
      clarificationQuestion: "",
      riskLevel: "LOW",
    },
  });
  const execution = calls.find(call => call.type === "execute").args;
  assert.equal(execution.actor, actor);
  assert.equal(execution.input.categoryId, 4);
  assert.equal(calls.find(call => call.type === "categories").args.ownerUserId, 8);
});

test("planner limits UPDATE targets to tasks in the authenticated user's collection", async () => {
  const { planner, calls } = setup(JSON.stringify({ action: "UPDATE", taskId: 17, input: { status: "DONE" } }));
  await planner.planAndExecute({ instruction: "Mark Prepare report as done", collectionId: 3, actor: { userId: 8, roleId: 2 } });
  assert.equal(calls.find(call => call.type === "execute").args.taskId, 17);
});

test("planner returns clarification without executing when Main AI asks a question", async () => {
  const { planner, calls } = setup(JSON.stringify({ needsClarification: true, question: "Which category should I use?" }));
  const result = await planner.planAndExecute({ instruction: "Create a task", collectionId: 3, actor: { userId: 8, roleId: 2 } });
  assert.equal(result.needsClarification, true);
  assert.equal(calls.some(call => call.type === "execute"), false);
});

test("planner rejects a model-selected task outside the owned candidate list", async () => {
  const { planner } = setup(JSON.stringify({ action: "DELETE", taskId: 999, input: {} }));
  await assert.rejects(
    planner.planAndExecute({ instruction: "Delete another task", collectionId: 3, actor: { userId: 8, roleId: 2 } }),
    error => error.code === "AI_TASK_TARGET_NOT_FOUND",
  );
});

test("planner rejects malformed structured model output", async () => {
  const { planner } = setup("not json");
  await assert.rejects(
    planner.planAndExecute({ instruction: "Create a task", collectionId: 3, actor: { userId: 8, roleId: 2 } }),
    error => error.code === "AI_TASK_ACTION_MALFORMED",
  );
});

test("planner reports progress through validation, AI planning and task execution", async () => {
  const { planner } = setup(JSON.stringify({ action: "CREATE", taskId: null, input: { title: "Prepare proposal", categoryId: 4 } }));
  const updates = [];
  await planner.planAndExecute({
    instruction: "Create a proposal task",
    collectionId: 3,
    actor: { userId: 8, roleId: 2 },
    onProgress: async (update) => updates.push(update),
  });
  assert.ok(updates.some((update) => update.stage === "Validating task action request"));
  assert.ok(updates.some((update) => update.stage === "Generating response"));
  assert.ok(updates.some((update) => update.stage === "Applying the approved task change"));
  assert.ok(updates.at(-1).progress >= updates[0].progress);
});

test("progress callback failures do not interrupt task action execution", async () => {
  const { planner } = setup(JSON.stringify({ action: "CREATE", taskId: null, input: { title: "Prepare proposal", categoryId: 4 } }));
  const result = await planner.planAndExecute({
    instruction: "Create a proposal task",
    collectionId: 3,
    actor: { userId: 8, roleId: 2 },
    onProgress: async () => { throw new Error("telemetry unavailable"); },
  });
  assert.equal(result.executed, true);
});


test("planner runs Task Understanding before loading task records and planning an action", async () => {
  const { planner, calls } = setup(JSON.stringify({ action: "CREATE", taskId: null, input: { title: "Prepare proposal", categoryId: 4 } }));
  await planner.planAndExecute({ instruction: "Create a proposal task", collectionId: 3, actor: { userId: 8, roleId: 2 } });
  assert.equal(calls[0].type, "understand");
  assert.equal(calls[0].args.task, "Create a proposal task");
  assert.ok(calls.some(call => call.type === "generate"));
});

test("planner stops before loading records or executing when Task Understanding needs clarification", async () => {
  const { planner, calls } = setup("unused", {
    analysis: {
      taskSummary: "Unclear task target",
      intent: "Update a task",
      goal: "Update the intended task",
      needsClarification: true,
      clarificationQuestion: "Which task should I update?",
      riskLevel: "MEDIUM",
    },
  });
  const result = await planner.planAndExecute({ instruction: "Update that task", collectionId: 3, actor: { userId: 8, roleId: 2 } });
  assert.equal(result.executed, false);
  assert.equal(result.needsClarification, true);
  assert.equal(result.question, "Which task should I update?");
  assert.equal(calls.some(call => call.type === "list"), false);
  assert.equal(calls.some(call => call.type === "generate"), false);
  assert.equal(calls.some(call => call.type === "execute"), false);
});
