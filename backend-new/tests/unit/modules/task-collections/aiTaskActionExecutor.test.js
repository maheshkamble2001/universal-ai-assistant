import test from "node:test";
import assert from "node:assert/strict";
import { createAITaskActionExecutor } from "../../../../src/modules/task-collections/application/createAITaskActionExecutor.js";

function setup({ settings = { enabled: true, actions: { create: true, update: true, delete: true } }, permission = true } = {}) {
  const calls = [];
  const audits = [];
  const taskService = {
    async create(input) { calls.push(["create", input]); return { id: 101, title: input.input.title }; },
    async update(input) { calls.push(["update", input]); return { id: input.taskId, title: input.input.title }; },
    async archive(input) { calls.push(["archive", input]); return { id: input.taskId, archived_at: "now" }; },
  };
  const executor = createAITaskActionExecutor({
    taskService,
    authorizationService: { async hasPermission(_actor, key) { calls.push(["permission", key]); return permission; } },
    autonomySettingsRepository: { async getForUser(userId) { calls.push(["settings", userId]); return settings; } },
    auditRepository: { async record(event) { audits.push(event); } },
  });
  return { executor, calls, audits };
}

test("AI CREATE uses the authenticated owner and marks task source as AI", async () => {
  const { executor, calls, audits } = setup();
  const result = await executor.execute({
    action: "CREATE", actor: { userId: 7, roleId: 2 }, collectionId: 9,
    input: { title: "Prepare release", categoryId: 3 },
  });
  assert.equal(result.executed, true);
  const createCall = calls.find(([name]) => name === "create")[1];
  assert.equal(createCall.ownerUserId, 7);
  assert.equal(createCall.input.source, "AI");
  assert.deepEqual(audits.map(item => item.outcome), ["ATTEMPTED", "SUCCEEDED"]);
});

test("AI UPDATE calls the owner-scoped task service", async () => {
  const { executor, calls } = setup();
  await executor.execute({
    action: "UPDATE", actor: { userId: 7 }, collectionId: 9, taskId: 101,
    input: { title: "Updated title" },
  });
  const updateCall = calls.find(([name]) => name === "update")[1];
  assert.equal(updateCall.ownerUserId, 7);
  assert.equal(updateCall.taskId, 101);
  assert.equal(updateCall.input.source, "AI");
});

test("AI DELETE is routed to soft archive, never hard delete", async () => {
  const { executor, calls } = setup();
  await executor.execute({ action: "DELETE", actor: { userId: 7 }, collectionId: 9, taskId: 101 });
  assert.equal(calls.some(([name]) => name === "archive"), true);
  assert.equal(calls.some(([name]) => name === "delete"), false);
});

test("disabled autonomy blocks execution before task mutation", async () => {
  const { executor, calls } = setup({ settings: { enabled: false, actions: {} } });
  await assert.rejects(
    executor.execute({ action: "CREATE", actor: { userId: 7 }, collectionId: 9, input: { title: "x" } }),
    error => error.code === "AI_AUTONOMY_DISABLED",
  );
  assert.equal(calls.some(([name]) => name === "create"), false);
});

test("missing RBAC permission blocks execution", async () => {
  const { executor, calls } = setup({ permission: false });
  await assert.rejects(
    executor.execute({ action: "DELETE", actor: { userId: 7 }, collectionId: 9, taskId: 101 }),
    error => error.code === "AI_TASK_PERMISSION_DENIED",
  );
  assert.equal(calls.some(([name]) => name === "archive"), false);
});

test("audit intent must be written before task mutation", async () => {
  const calls = [];
  const executor = createAITaskActionExecutor({
    taskService: {
      async create() { calls.push("mutated"); return { id: 1 }; },
      async update() { return {}; }, async archive() { return {}; },
    },
    authorizationService: { async hasPermission() { return true; } },
    autonomySettingsRepository: { async getForUser() { return { enabled: true, actions: { create: true } }; } },
    auditRepository: { async record(event) { calls.push(event.outcome); if (event.outcome === "ATTEMPTED") throw new Error("audit unavailable"); } },
  });
  await assert.rejects(executor.execute({
    action: "CREATE", actor: { userId: 2 }, collectionId: 4, input: { title: "x" },
  }));
  assert.deepEqual(calls, ["ATTEMPTED"]);
});

test("authenticated actor is mandatory and cannot be supplied by model payload", async () => {
  const { executor, calls } = setup();
  await assert.rejects(
    executor.execute({ action: "CREATE", actor: null, collectionId: 9, input: { title: "x", userId: 999 } }),
    error => error.code === "AUTHENTICATION_REQUIRED",
  );
  assert.equal(calls.length, 0);
});
