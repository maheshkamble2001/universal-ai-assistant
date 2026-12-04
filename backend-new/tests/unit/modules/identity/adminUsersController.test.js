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

function setup(list) {
  const authService = {
    login: async () => ({}),
    logout: async () => true,
  };
  const userService = {
    getById: async () => null,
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
