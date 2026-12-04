import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceController } from "../../../../src/modules/workspaces/api/createWorkspaceController.js";
function response() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }
function setup(service) { return createWorkspaceController({ workspaceService: service }); }
test("workspace listing rejects non Master Admin users", async () => {
  const controller = setup({ list: async () => ({ count: 0, rows: [] }), create: async () => ({}) });
  const res = response();
  await controller.list({ auth: { userId: 2, roleId: 2, isMasterAdmin: false }, query: {} }, res);
  assert.equal(res.statusCode, 403);
});
test("workspace listing applies bounded search and pagination", async () => {
  let received;
  const controller = setup({ list: async options => { received = options; return { count: 1, rows: [{ id: 1 }] }; }, create: async () => ({}) });
  const res = response();
  await controller.list({ auth: { userId: 1, roleId: 1, isMasterAdmin: true }, query: { page: "1", limit: "10", search: " team " } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(received, { limit: 10, offset: 0, search: "team" });
  assert.equal(res.body.pagination.totalRecords, 1);
});
test("workspace creation uses authenticated Master Admin as owner", async () => {
  let received;
  const controller = setup({ list: async () => ({ count: 0, rows: [] }), create: async input => { received = input; return { id: 9, ...input }; } });
  const res = response();
  await controller.create({ auth: { userId: 7, roleId: 1, isMasterAdmin: true }, body: { name: "Product Team" } }, res);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(received, { name: "Product Team", ownerUserId: 7 });
});
