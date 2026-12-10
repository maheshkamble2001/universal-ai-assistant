import test from "node:test";
import assert from "node:assert/strict";
import { createIdentityController } from "../../../../src/modules/identity/api/createIdentityController.js";

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function setup(list, getById = async () => null) {
  const authService = {
    login: async () => ({}),
    logout: async () => true,
  };
  const userService = {
    getById,
    list,
  };
  return createIdentityController({ authService, userService });
}

test("admin user listing applies defaults and returns legacy pagination contract", async () => {
  let received;
  const controller = setup(async (options) => {
    received = options;
    return { count: 21, rows: [{ id: 3, name: "A User" }] };
  });
  const res = response();
  await controller.listAdminUsers({ query: {} }, res, (error) => { throw error; });
  assert.deepEqual(received, { limit: 10, offset: 0, search: "", role: "all", status: "all" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.pagination, {
    page: 1, limit: 10, totalRecords: 21, totalPages: 3,
    hasNextPage: true, hasPreviousPage: false,
  });
  assert.deepEqual(res.body.data, [{ id: 3, name: "A User" }]);
});

test("admin user listing sanitizes filters and clamps page to the last available page", async () => {
  const calls = [];
  const controller = setup(async (options) => {
    calls.push(options);
    return { count: 12, rows: options.offset === 10 ? [{ id: 2 }] : [] };
  });
  const res = response();
  await controller.listAdminUsers({
    query: { page: "99", limit: "10", search: "  jane  ", role: "admin", status: "inactive" },
  }, res, (error) => { throw error; });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { limit: 10, offset: 980, search: "jane", role: "admin", status: "inactive" });
  assert.deepEqual(calls[1], { limit: 10, offset: 10, search: "jane", role: "admin", status: "inactive" });
  assert.equal(res.body.pagination.page, 2);
  assert.equal(res.body.pagination.hasPreviousPage, true);
  assert.equal(res.body.pagination.hasNextPage, false);
});

test("admin user listing bounds page size and search length", async () => {
  let received;
  const controller = setup(async (options) => {
    received = options;
    return { count: 0, rows: [] };
  });
  const res = response();
  await controller.listAdminUsers({
    query: { page: "-1", limit: "500", search: "x".repeat(150), role: "unexpected", status: "unexpected" },
  }, res, (error) => { throw error; });
  assert.equal(received.limit, 100);
  assert.equal(received.offset, 0);
  assert.equal(received.search.length, 100);
  assert.equal(received.role, "all");
  assert.equal(received.status, "all");
});

test("admin dashboard returns only the active Master Admin profile fields", async () => {
  const controller = setup(async () => ({ count: 0, rows: [] }), async (id) => ({
    id, name: "Master Admin", email: "master@example.test", roleId: 1, isMasterAdmin: true, isActive: true,
  }));
  const res = response();
  await controller.getAdminDashboard({ auth: { userId: 1 } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.admin, { id: 1, name: "Master Admin", email: "master@example.test" });
  assert.equal(res.body.data.adminId, 1);
  assert.equal(res.body.data.roleId, 1);
  assert.equal(res.body.data.isMasterAdmin, true);
  assert.equal(typeof res.body.data.checkedAt, "string");
  assert.equal("password_hash" in res.body.data.admin, false);
});

test("admin dashboard rejects inactive or non-Master-Admin account records", async () => {
  const controller = setup(async () => ({ count: 0, rows: [] }), async () => ({
    id: 2, name: "Standard User", email: "user@example.test", roleId: 2, isMasterAdmin: false, isActive: true,
  }));
  const res = response();
  await controller.getAdminDashboard({ auth: { userId: 2 } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, "MASTER_ADMIN_REQUIRED");
});

test("admin dashboard returns not found when the authenticated account no longer exists", async () => {
  const controller = setup(async () => ({ count: 0, rows: [] }));
  const res = response();
  await controller.getAdminDashboard({ auth: { userId: 999 } }, res, (error) => { throw error; });
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.code, "ADMIN_ACCOUNT_NOT_FOUND");
});
