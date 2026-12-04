import { DataTypes, Sequelize } from "sequelize";
const registry = new WeakMap();
export function registerAuthModels(sequelize) {
  if (!(sequelize instanceof Sequelize)) throw new TypeError("A Sequelize connection is required.");
  const cached = registry.get(sequelize);
  if (cached) return cached;
  const User = sequelize.models.User || sequelize.define("User", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    full_name: { type: DataTypes.TEXT, allowNull: false },
    email: { type: DataTypes.TEXT, allowNull: false, unique: true },
    password_hash: { type: DataTypes.TEXT, allowNull: false },
    role_id: { type: DataTypes.INTEGER, allowNull: false },
    is_master_admin: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    is_active: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "users", timestamps: false, freezeTableName: true });
  const AuthSession = sequelize.models.AuthSession || sequelize.define("AuthSession", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    is_active: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    expires_at: { type: DataTypes.TEXT, allowNull: false },
    revoked_at: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "auth_sessions", timestamps: false, freezeTableName: true });
  const Role = sequelize.models.Role || sequelize.define("Role", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "roles", timestamps: false, freezeTableName: true });
  const Permission = sequelize.models.Permission || sequelize.define("Permission", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "permissions", timestamps: false, freezeTableName: true });
  const RolePermission = sequelize.models.RolePermission || sequelize.define("RolePermission", {
    role_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    permission_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "role_permissions", timestamps: false, freezeTableName: true });
  if (!Role.associations.permissions) {
    Role.belongsToMany(Permission, { through: RolePermission, foreignKey: "role_id", otherKey: "permission_id", as: "permissions", constraints: false });
  }
  if (!Permission.associations.roles) {
    Permission.belongsToMany(Role, { through: RolePermission, foreignKey: "permission_id", otherKey: "role_id", as: "roles", constraints: false });
  }
  if (!Role.associations.users) Role.hasMany(User, { foreignKey: "role_id", as: "users", constraints: false });
  if (!User.associations.role) User.belongsTo(Role, { foreignKey: "role_id", as: "role", constraints: false });
  if (!User.associations.sessions) User.hasMany(AuthSession, { foreignKey: "user_id", as: "sessions", constraints: false });
  if (!AuthSession.associations.user) AuthSession.belongsTo(User, { foreignKey: "user_id", as: "user", constraints: false });
  const models = Object.freeze({ User, AuthSession, Role, Permission, RolePermission });
  registry.set(sequelize, models);
  return models;
}
