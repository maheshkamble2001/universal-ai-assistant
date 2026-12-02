import { DataTypes, Sequelize } from "sequelize";

function assertSequelizeInstance(connection, key) {
  if (!(connection instanceof Sequelize)) {
    throw new TypeError(`Expected a Sequelize connection for "${key}".`);
  }
}

function defineModel(connection, modelName, tableName, attributes) {
  return connection.define(modelName, attributes, {
    tableName,
    timestamps: false,
    freezeTableName: true,
  });
}

/**
 * Registers the existing application models against their owning databases.
 *
 * Cross-database identifiers deliberately remain scalar columns. Sequelize
 * associations are only created when both models share the same connection.
 * This function defines models only; it never syncs or alters database tables.
 */
export function registerApplicationModels({ neon, prisma, supabase }) {
  assertSequelizeInstance(neon, "neon");
  assertSequelizeInstance(prisma, "prisma");
  assertSequelizeInstance(supabase, "supabase");

  // Neon: identity, authorization, sessions and workspaces.
  const User = defineModel(neon, "User", "users", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    full_name: { type: DataTypes.TEXT, allowNull: false },
    email: { type: DataTypes.TEXT, allowNull: false, unique: true },
    password_hash: { type: DataTypes.TEXT, allowNull: false },
    role_id: { type: DataTypes.INTEGER, allowNull: false },
    is_master_admin: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    is_active: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const Role = defineModel(neon, "Role", "roles", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const Permission = defineModel(neon, "Permission", "permissions", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const RolePermission = defineModel(neon, "RolePermission", "role_permissions", {
    role_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    permission_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const Workspace = defineModel(neon, "Workspace", "workspaces", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    owner_user_id: { type: DataTypes.INTEGER, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const WorkspaceMember = defineModel(neon, "WorkspaceMember", "workspace_members", {
    workspace_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    membership_role: { type: DataTypes.TEXT, allowNull: false, defaultValue: "MEMBER" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AuthSession = defineModel(neon, "AuthSession", "auth_sessions", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    is_active: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    expires_at: { type: DataTypes.TEXT, allowNull: false },
    revoked_at: { type: DataTypes.TEXT, allowNull: true },
  });

  Role.hasMany(User, { foreignKey: "role_id", as: "users" });
  User.belongsTo(Role, { foreignKey: "role_id", as: "role" });
  Role.belongsToMany(Permission, {
    through: RolePermission,
    foreignKey: "role_id",
    otherKey: "permission_id",
    as: "permissions",
  });
  Permission.belongsToMany(Role, {
    through: RolePermission,
    foreignKey: "permission_id",
    otherKey: "role_id",
    as: "roles",
  });
  User.hasMany(Workspace, { foreignKey: "owner_user_id", as: "ownedWorkspaces" });
  Workspace.belongsTo(User, { foreignKey: "owner_user_id", as: "owner" });
  Workspace.belongsToMany(User, {
    through: WorkspaceMember,
    foreignKey: "workspace_id",
    otherKey: "user_id",
    as: "members",
  });
  User.belongsToMany(Workspace, {
    through: WorkspaceMember,
    foreignKey: "user_id",
    otherKey: "workspace_id",
    as: "workspaces",
  });
  Workspace.hasMany(WorkspaceMember, { foreignKey: "workspace_id", as: "membershipRecords" });
  WorkspaceMember.belongsTo(Workspace, { foreignKey: "workspace_id", as: "workspace" });
  User.hasMany(WorkspaceMember, { foreignKey: "user_id", as: "workspaceMemberships" });
  WorkspaceMember.belongsTo(User, { foreignKey: "user_id", as: "user" });
  User.hasMany(AuthSession, { foreignKey: "user_id", as: "sessions" });
  AuthSession.belongsTo(User, { foreignKey: "user_id", as: "user" });

  // Prisma PostgreSQL: provider catalogue, models, test history and profiles.
  // created_by and AIProfile.workspace_id are Neon IDs, not cross-DB relations.
  const AIProvider = defineModel(prisma, "AIProvider", "ai_providers", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    slug: { type: DataTypes.TEXT, allowNull: false, unique: true },
    provider_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "external" },
    base_url: { type: DataTypes.TEXT, allowNull: true },
    encrypted_api_key: { type: DataTypes.TEXT, allowNull: true },
    encryption_iv: { type: DataTypes.TEXT, allowNull: true },
    encryption_auth_tag: { type: DataTypes.TEXT, allowNull: true },
    default_model: { type: DataTypes.TEXT, allowNull: true },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AIModel = defineModel(prisma, "AIModel", "ai_models", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    provider_id: { type: DataTypes.INTEGER, allowNull: false },
    model_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    version_label: { type: DataTypes.TEXT, allowNull: true },
    configuration_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    last_test_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "unknown" },
    last_tested_at: { type: DataTypes.TEXT, allowNull: true },
    last_response_ms: { type: DataTypes.INTEGER, allowNull: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AIModelTestLog = defineModel(prisma, "AIModelTestLog", "ai_model_test_logs", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    model_id: { type: DataTypes.INTEGER, allowNull: false },
    success: { type: DataTypes.INTEGER, allowNull: false },
    response_ms: { type: DataTypes.INTEGER, allowNull: true },
    message: { type: DataTypes.TEXT, allowNull: false },
    tested_by: { type: DataTypes.INTEGER, allowNull: true },
    tested_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AIProfile = defineModel(prisma, "AIProfile", "ai_profiles", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    workspace_id: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    provider_id: { type: DataTypes.INTEGER, allowNull: false },
    model: { type: DataTypes.TEXT, allowNull: false },
    system_instructions: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  AIProvider.hasMany(AIModel, { foreignKey: "provider_id", as: "models" });
  AIModel.belongsTo(AIProvider, { foreignKey: "provider_id", as: "provider" });
  AIModel.hasMany(AIModelTestLog, { foreignKey: "model_id", as: "testLogs" });
  AIModelTestLog.belongsTo(AIModel, { foreignKey: "model_id", as: "model" });
  AIProvider.hasMany(AIProfile, { foreignKey: "provider_id", as: "profiles" });
  AIProfile.belongsTo(AIProvider, { foreignKey: "provider_id", as: "provider" });

  // Supabase PostgreSQL: conversations and messages. user_id/profile_id remain
  // external IDs (Neon/Prisma respectively); only conversation_id is local.
  const Conversation = defineModel(supabase, "Conversation", "conversations", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.TEXT, allowNull: false, defaultValue: "New Chat" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    profile_id: { type: DataTypes.INTEGER, allowNull: true },
  });

  const Message = defineModel(supabase, "Message", "messages", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    conversation_id: { type: DataTypes.INTEGER, allowNull: false },
    role: { type: DataTypes.TEXT, allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    provider: { type: DataTypes.TEXT, allowNull: true },
    model: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  Conversation.hasMany(Message, { foreignKey: "conversation_id", as: "messages" });
  Message.belongsTo(Conversation, { foreignKey: "conversation_id", as: "conversation" });

  return Object.freeze({
    neon: Object.freeze({ User, Role, Permission, RolePermission, Workspace, WorkspaceMember, AuthSession }),
    prisma: Object.freeze({ AIProvider, AIModel, AIModelTestLog, AIProfile }),
    supabase: Object.freeze({ Conversation, Message }),
  });
}

export default registerApplicationModels;
