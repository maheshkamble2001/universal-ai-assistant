import test from "node:test";
import assert from "node:assert/strict";
import { createAuthorizationController } from "../../../../src/modules/authorization/api/createAuthorizationController.js";

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}
function makeRequest(roleId = 1, isMasterAdmin = true, roleParam = "3") {
  return { auth: { roleId, isMasterAdmin }, params: { roleId: roleParam } };
}

test("getRole returns the requested role to Master Admin", async () => {
  const expected = { id: 3, name: "SUPPORT", description: "Support team" };
  const controller = createAuthorizationController({
    authorizationService: { getRoleById: async id => { assert.equal(id, "3"); return expected; } },
  });
  const response = makeResponse();
  await controller.getRole(makeRequest(), response);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { success: true, data: expected });
});

test("getRole rejects users without Master Admin privileges", async () => {
  let serviceCalled = false;
  const controller = createAuthorizationController({
    authorizationService: { getRoleById: async () => { serviceCalled = true; return {}; } },
  });
  const response = makeResponse();
  await controller.getRole(makeRequest(2, false), response);
  assert.equal(response.statusCode, 403);
  assert.deepEqual(response.body, { success: false, message: "Master Admin privileges are required." });
  assert.equal(serviceCalled, false);
});

test("getRole returns the service 404 response when a role does not exist", async () => {
  const controller = createAuthorizationController({
    authorizationService: { getRoleById: async () => { throw Object.assign(new Error("Role not found."), { statusCode: 404 }); } },
  });
  const response = makeResponse();
  await controller.getRole(makeRequest(), response);
  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.body, { success: false, message: "Role not found." });
});

test("getRole hides unexpected internal service errors", async () => {
  const controller = createAuthorizationController({
    authorizationService: { getRoleById: async () => { throw new Error("database credentials leaked"); } },
  });
  const response = makeResponse();
  await controller.getRole(makeRequest(), response);
  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, { success: false, message: "Internal server error." });
});

test("deleteRole delegates to the service and returns the deletion result", async () => {
  const controller = createAuthorizationController({ authorizationService: { deleteRole: async id => ({ id: Number(id), deleted: true }) } });
  const response = makeResponse();
  await controller.deleteRole(makeRequest(), response);
  assert.deepEqual(response.body, { success: true, data: { id: 3, deleted: true } });
});
test("permission matrix is restricted to Master Admin", async () => {
  let called = false;
  const controller = createAuthorizationController({ authorizationService: { getPermissionMatrix: async () => { called = true; return {}; } } });
  const response = makeResponse();
  await controller.permissionMatrix(makeRequest(2, false), response);
  assert.equal(response.statusCode, 403);
  assert.equal(called, false);
});
test("permission update and delete endpoints delegate validated identifiers", async () => {
  const controller = createAuthorizationController({ authorizationService: {
    updatePermission: async (id, body) => ({ id: Number(id), ...body }),
    deletePermission: async id => ({ id: Number(id), deleted: true }),
  } });
  const updateResponse = makeResponse();
  await controller.updatePermission({ ...makeRequest(), params: { permissionId: "4" }, body: { description: "Read users" } }, updateResponse);
  assert.deepEqual(updateResponse.body, { success: true, data: { id: 4, description: "Read users" } });
  const deleteResponse = makeResponse();
  await controller.deletePermission({ ...makeRequest(), params: { permissionId: "4" } }, deleteResponse);
  assert.deepEqual(deleteResponse.body, { success: true, data: { id: 4, deleted: true } });
});
test("assignUserRole delegates the target user and role identifiers", async () => {
  const controller = createAuthorizationController({ authorizationService: { assignUserRole: async (userId, roleId) => ({ userId: Number(userId), roleId: Number(roleId) }) } });
  const response = makeResponse();
  await controller.assignUserRole({ ...makeRequest(), params: { userId: "12" }, body: { roleId: 3 } }, response);
  assert.deepEqual(response.body, { success: true, data: { userId: 12, roleId: 3 } });
});
