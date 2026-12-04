import test from "node:test";
import assert from "node:assert/strict";
import { createPermissionMiddleware } from "../../../../src/modules/authorization/api/createPermissionMiddleware.js";
function response() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }
test("permission middleware rejects unauthenticated requests", async () => {
  const guard = createPermissionMiddleware({ authorizationService: { hasPermission: async () => true } })("users.read");
  const res = response(); let nextCalled = false;
  await guard({ auth: null }, res, () => { nextCalled = true; });
  assert.equal(res.statusCode, 401); assert.equal(nextCalled, false);
});
test("permission middleware rejects users without permission", async () => {
  const guard = createPermissionMiddleware({ authorizationService: { hasPermission: async () => false } })("users.read");
  const res = response(); let nextCalled = false;
  await guard({ auth: { roleId: 2 } }, res, () => { nextCalled = true; });
  assert.equal(res.statusCode, 403); assert.equal(nextCalled, false);
});
test("permission middleware allows authorized requests", async () => {
  const guard = createPermissionMiddleware({ authorizationService: { hasPermission: async () => true } })("users.read");
  const res = response(); let nextCalled = false;
  await guard({ auth: { roleId: 2 } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});
