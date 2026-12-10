import { DataTypes, Sequelize } from "sequelize";
const registry = new WeakMap();
export function registerWorkspaceModels(sequelize, { User } = {}) {
  if (!(sequelize instanceof Sequelize)) throw new TypeError("A Sequelize connection is required.");
  const registeredUser = User || sequelize.models.User;
  if (!registeredUser) throw new TypeError("A registered Sequelize User model is required.");
  const cached = registry.get(sequelize);
  if (cached) return cached;
  const Workspace = sequelize.models.Workspace || sequelize.define("Workspace", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    owner_user_id: { type: DataTypes.INTEGER, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "workspaces", timestamps: false, freezeTableName: true });
  const WorkspaceMember = sequelize.models.WorkspaceMember || sequelize.define("WorkspaceMember", {
    workspace_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    membership_role: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "workspace_members", timestamps: false, freezeTableName: true });
  if (!Workspace.associations.owner) Workspace.belongsTo(registeredUser, { foreignKey: "owner_user_id", as: "owner", constraints: false });
  if (!Workspace.associations.members) Workspace.hasMany(WorkspaceMember, { foreignKey: "workspace_id", as: "members", constraints: false });
  if (!WorkspaceMember.associations.workspace) WorkspaceMember.belongsTo(Workspace, { foreignKey: "workspace_id", as: "workspace", constraints: false });
  if (!WorkspaceMember.associations.user) WorkspaceMember.belongsTo(registeredUser, { foreignKey: "user_id", as: "user", constraints: false });
  const models = Object.freeze({ Workspace, WorkspaceMember });
  registry.set(sequelize, models);
  return models;
}
