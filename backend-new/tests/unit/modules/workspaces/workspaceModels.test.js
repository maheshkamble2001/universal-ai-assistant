import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { registerAuthModels } from "../../../../src/modules/identity/infrastructure/registerAuthModels.js";
import { registerWorkspaceModels } from "../../../../src/modules/workspaces/infrastructure/registerWorkspaceModels.js";

test("workspace models map workspace_members.created_at and use application-level associations", () => {
  const sequelize = new Sequelize("postgres://user:pass@localhost:5432/test", { logging: false });
  try {
    const identity = registerAuthModels(sequelize);
    const { Workspace, WorkspaceMember } = registerWorkspaceModels(sequelize, { User: identity.User });
    assert.ok(WorkspaceMember.rawAttributes.created_at);
    assert.equal(WorkspaceMember.rawAttributes.created_at.allowNull, false);
    assert.equal(Workspace.associations.owner.foreignKey, "owner_user_id");
    assert.equal(Workspace.associations.owner.options.constraints, false);
    assert.equal(WorkspaceMember.associations.user.options.constraints, false);
  } finally {
    void sequelize.close();
  }
});
