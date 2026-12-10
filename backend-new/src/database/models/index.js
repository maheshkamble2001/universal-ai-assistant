
import sequelize from "../config/database.js";

import User from "./User.js";
import Role from "./Role.js";
import Permission from "./Permission.js";
import RolePermission from "./RolePermission.js";
import Workspace from "./Workspace.js";
import WorkspaceMember from "./WorkspaceMember.js";
import AuthSession from "./AuthSession.js";
import AIProvider from "./AIProvider.js";
import AIModel from "./AIModel.js";
import AIModelTestLog from "./AIModelTestLog.js";
import AIProfile from "./AIProfile.js";
import Conversation from "./Conversation.js";
import Message from "./Message.js";

// User and Role
Role.hasMany(User, { foreignKey: "role_id", as: "users" });
User.belongsTo(Role, { foreignKey: "role_id", as: "role" });

// Role and Permission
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

// Workspace ownership
User.hasMany(Workspace, {
  foreignKey: "owner_user_id",
  as: "ownedWorkspaces",
});

Workspace.belongsTo(User, {
  foreignKey: "owner_user_id",
  as: "owner",
});

// Workspace membership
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

// Direct workspace membership records
Workspace.hasMany(WorkspaceMember, {
  foreignKey: "workspace_id",
  as: "membershipRecords",
});

WorkspaceMember.belongsTo(Workspace, {
  foreignKey: "workspace_id",
});

User.hasMany(WorkspaceMember, {
  foreignKey: "user_id",
  as: "workspaceMemberships",
});

WorkspaceMember.belongsTo(User, {
  foreignKey: "user_id",
});

// User sessions
User.hasMany(AuthSession, {
  foreignKey: "user_id",
  as: "sessions",
});

AuthSession.belongsTo(User, {
  foreignKey: "user_id",
});

// AI Providers
User.hasMany(AIProvider, {
  foreignKey: "created_by",
  as: "createdAIProviders",
});

AIProvider.belongsTo(User, {
  foreignKey: "created_by",
  as: "creator",
});

// AI Models
AIProvider.hasMany(AIModel, {
  foreignKey: "provider_id",
  as: "models",
});

AIModel.belongsTo(AIProvider, {
  foreignKey: "provider_id",
  as: "provider",
});

User.hasMany(AIModel, {
  foreignKey: "created_by",
  as: "createdAIModels",
});

AIModel.belongsTo(User, {
  foreignKey: "created_by",
  as: "creator",
});

// AI Model test logs
AIModel.hasMany(AIModelTestLog, {
  foreignKey: "model_id",
  as: "testLogs",
});

AIModelTestLog.belongsTo(AIModel, {
  foreignKey: "model_id",
  as: "model",
});

User.hasMany(AIModelTestLog, {
  foreignKey: "tested_by",
  as: "aiModelTestLogs",
});

AIModelTestLog.belongsTo(User, {
  foreignKey: "tested_by",
  as: "tester",
});

// AI Profiles
Workspace.hasMany(AIProfile, {
  foreignKey: "workspace_id",
  as: "aiProfiles",
});

AIProfile.belongsTo(Workspace, {
  foreignKey: "workspace_id",
  as: "workspace",
});

AIProvider.hasMany(AIProfile, {
  foreignKey: "provider_id",
  as: "profiles",
});

AIProfile.belongsTo(AIProvider, {
  foreignKey: "provider_id",
  as: "provider",
});

User.hasMany(AIProfile, {
  foreignKey: "created_by",
  as: "createdAIProfiles",
});

AIProfile.belongsTo(User, {
  foreignKey: "created_by",
  as: "creator",
});

// Conversations
User.hasMany(Conversation, {
  foreignKey: "user_id",
  as: "conversations",
});

Conversation.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

AIProfile.hasMany(Conversation, {
  foreignKey: "profile_id",
  as: "conversations",
});

Conversation.belongsTo(AIProfile, {
  foreignKey: "profile_id",
  as: "profile",
});

// Messages
Conversation.hasMany(Message, {
  foreignKey: "conversation_id",
  as: "messages",
});

Message.belongsTo(Conversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

const models = {
  User,
  Role,
  Permission,
  RolePermission,
  Workspace,
  WorkspaceMember,
  AuthSession,
  AIProvider,
  AIModel,
  AIModelTestLog,
  AIProfile,
  Conversation,
  Message,
};

export { sequelize };

export {
  User,
  Role,
  Permission,
  RolePermission,
  Workspace,
  WorkspaceMember,
  AuthSession,
  AIProvider,
  AIModel,
  AIModelTestLog,
  AIProfile,
  Conversation,
  Message,
};

export default models;
