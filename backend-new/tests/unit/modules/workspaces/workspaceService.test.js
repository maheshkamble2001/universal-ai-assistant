import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceService } from "../../../../src/modules/workspaces/application/workspaceService.js";
test("workspace listing clamps page size and bounds search", async () => {
  let received;
  const service = createWorkspaceService({ repository: { list: async options => { received = options; return { count: 0, rows: [] }; }, create: async () => ({}) } });
  await service.list({ limit: 500, offset: -4, search: "x".repeat(140) });
  assert.deepEqual(received, { limit: 100, offset: 0, search: "x".repeat(100) });
});
test("workspace creation validates name and owner before persistence", async () => {
  let calls = 0;
  const service = createWorkspaceService({ repository: { list: async () => ({ count: 0, rows: [] }), create: async input => { calls++; return input; } } });
  await assert.rejects(() => service.create({ name: "ab", ownerUserId: 2 }), { code: "VALIDATION_ERROR", statusCode: 400 });
  await assert.rejects(() => service.create({ name: "Workspace", ownerUserId: 0 }), { code: "VALIDATION_ERROR", statusCode: 400 });
  assert.deepEqual(await service.create({ name: " Workspace ", ownerUserId: "2" }), { name: "Workspace", ownerUserId: 2 });
  assert.equal(calls, 1);
});
test("workspace uniqueness conflicts return a stable conflict error", async () => {
  const service = createWorkspaceService({ repository: { list: async () => ({}), create: async () => { throw Object.assign(new Error("duplicate"), { name: "SequelizeUniqueConstraintError" }); } } });
  await assert.rejects(() => service.create({ name: "Workspace", ownerUserId: 2 }), { code: "CONFLICT", statusCode: 409 });
});
