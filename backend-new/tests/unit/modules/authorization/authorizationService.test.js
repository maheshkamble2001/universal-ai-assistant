import test from "node:test";
import assert from "node:assert/strict";
import { createAuthorizationService } from "../../../../src/modules/authorization/application/authorizationService.js";
function makeRepository(overrides = {}) {
  return {
    hasPermission: async () => ({ role_name: "USER" }),
    listRoles: async () => [{ id: 1, name: "MASTER_ADMIN" }, { id: 2, name: "USER" }],
    findRoleById: async id => id === 99 ? null : ({ id, name: id === 1 ? "MASTER_ADMIN" : id === 2 ? "USER" : "SUPPORT" }),
    createRole: async input => ({ id: 3, ...input }),
    updateRoleDescription: async () => true,
    listPermissions: async () => [{ id: 4, name: "users.read" }],
    listRolePermissions: async id => ({ roleId: id, permissions: [{ id: 4, name: "users.read" }] }),
    listPermissionNamesForRole: async () => ["users.read"],
    findPermissionIds: async ids => ids.map(id => ({ id })),
    assignRolePermissions: async (id, ids) => ({ roleId: id, permissionIds: ids }),
    ...overrides,
  };
}
test("Master Admin bypasses role assignments but must retain both identity flags", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository({ hasPermission: async () => null }) });
  assert.equal(await service.hasPermission({ roleId: 1, isMasterAdmin: true }, "users.read"), true);
  assert.equal(await service.hasPermission({ roleId: 1, isMasterAdmin: false }, "users.read"), false);
  assert.equal(await service.hasPermission({ roleId: 2, isMasterAdmin: false }, "users.read"), false);
});
test("role creation rejects reserved names and normalizes custom role names", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository() });
  await assert.rejects(() => service.createRole({ name: "MASTER_ADMIN" }), { code: "VALIDATION_ERROR" });
  assert.deepEqual(await service.createRole({ name: "support team", description: "Support" }), { id: 3, name: "SUPPORT_TEAM", description: "Support" });
});
test("system roles cannot be modified", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository() });
  await assert.rejects(() => service.updateRole(1, { description: "changed" }), { code: "PROTECTED_ROLE" });
  await assert.rejects(() => service.updateRole(2, { description: "changed" }), { code: "PROTECTED_ROLE" });
});
test("permission assignment validates role and permission identifiers", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository() });
  await assert.rejects(() => service.assignRolePermissions(99, []), { code: "NOT_FOUND" });
  await assert.rejects(() => service.assignRolePermissions(3, [0]), { code: "VALIDATION_ERROR" });
  await assert.rejects(() => service.assignRolePermissions(1, []), { code: "PROTECTED_ROLE" });
  assert.deepEqual(await service.assignRolePermissions(3, [4, 4]), { roleId: 3, permissionIds: [4] });
});
test("menu permissions are loaded for the authenticated role", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository() });
  assert.deepEqual(await service.getPermissionNames({ roleId: 2, isMasterAdmin: false }), ["users.read"]);
});
test("role lookup returns a role by a valid positive identifier", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository() });
  assert.deepEqual(await service.getRoleById("3"), { id: 3, name: "SUPPORT" });
});
test("role lookup rejects invalid identifiers and missing roles", async () => {
  const service = createAuthorizationService({ permissionRepository: makeRepository() });
  await assert.rejects(() => service.getRoleById("0"), { code: "VALIDATION_ERROR", statusCode: 400 });
  await assert.rejects(() => service.getRoleById("not-a-number"), { code: "VALIDATION_ERROR", statusCode: 400 });
  await assert.rejects(() => service.getRoleById(99), { code: "NOT_FOUND", statusCode: 404 });
});
