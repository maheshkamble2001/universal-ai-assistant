import test from "node:test";
import assert from "node:assert/strict";
import { createMasterAdminMiddleware } from "../../../../src/modules/authorization/api/createMasterAdminMiddleware.js";

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("master admin guard rejects unauthenticated requests", () => {
  const guard = createMasterAdminMiddleware();
  const res = response();
  let called = false;
  guard({ auth: null }, res, () => { called = true; });
  assert.equal(res.statusCode, 401);
  assert.equal(called, false);
});

test("master admin guard rejects regular users even when role permission exists", () => {
  const guard = createMasterAdminMiddleware();
  const res = response();
  let called = false;
  guard({ auth: { userId: 8, roleId: 2, isMasterAdmin: false } }, res, () => { called = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
});

test("master admin guard rejects role id 1 without master identity flag", () => {
  const guard = createMasterAdminMiddleware();
  const res = response();
  let called = false;
  guard({ auth: { userId: 1, roleId: 1, isMasterAdmin: false } }, res, () => { called = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
});

test("master admin guard allows role id 1 with master identity flag", () => {
  const guard = createMasterAdminMiddleware();
  const res = response();
  let called = false;
  guard({ auth: { userId: 1, roleId: 1, isMasterAdmin: true } }, res, () => { called = true; });
  assert.equal(res.statusCode, 200);
  assert.equal(called, true);
});
