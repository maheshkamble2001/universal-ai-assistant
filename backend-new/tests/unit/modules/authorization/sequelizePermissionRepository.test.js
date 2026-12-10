import test from "node:test";
import assert from "node:assert/strict";
import { createSequelizePermissionRepository } from "../../../../src/modules/authorization/infrastructure/sequelizePermissionRepository.js";
test("requires registered authorization models", () => {
  assert.throws(() => createSequelizePermissionRepository(), /registered Sequelize/);
});
test("uses the Role-Permission Sequelize association for permission checks", async () => {
  let options;
  const repository = createSequelizePermissionRepository({
    Role: { findOne: async value => { options = value; return { name: "USER", permissions: [{ name: "users.read" }] }; } },
    Permission: {},
    RolePermission: {},
  });
  assert.deepEqual(await repository.hasPermission(2, "users.read"), { role_name: "USER", permission_name: "users.read" });
  assert.equal(options.include[0].as, "permissions");
});
