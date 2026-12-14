import { DataTypes, Sequelize } from "sequelize";
import { registerClassificationModels } from "./registerClassificationModels.js";

function assertSequelizeInstance(connection, key) {
  if (!(connection instanceof Sequelize)) {
    throw new TypeError(`Expected a Sequelize connection for "${key}".`);
  }
}

function defineModel(connection, modelName, tableName, attributes) {
  // Other modules may register a shared model first (for example, Provider
  // Management registers AIProvider/AIModel before Chat Data starts). Reuse
  // that exact Sequelize model so its associations are not registered twice.
  return connection.models[modelName] || connection.define(modelName, attributes, {
    tableName,
    timestamps: false,
    freezeTableName: true,
  });
}

// A server process should register each database's models only once.
// The tuple check prevents accidentally reusing a registry with mixed DBs.
const registeredModelSets = new WeakMap();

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

  const existing = registeredModelSets.get(neon);
  if (existing) {
    if (existing.connections.prisma !== prisma || existing.connections.supabase !== supabase) {
      throw new Error("Application models are already registered with different database connections.");
    }
    return existing.models;
  }

  // Supabase PostgreSQL: identity, authorization, sessions and workspaces.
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

  if (!Role.associations.users) Role.hasMany(User, { foreignKey: "role_id", as: "users", constraints: false });
  if (!User.associations.role) User.belongsTo(Role, { foreignKey: "role_id", as: "role", constraints: false });
  if (!Role.associations.permissions) Role.belongsToMany(Permission, {
    through: RolePermission,
    foreignKey: "role_id",
    otherKey: "permission_id",
    as: "permissions",
    constraints: false,
  });
  if (!Permission.associations.roles) Permission.belongsToMany(Role, {
    through: RolePermission,
    foreignKey: "permission_id",
    otherKey: "role_id",
    as: "roles",
    constraints: false,
  });
  if (!User.associations.ownedWorkspaces) User.hasMany(Workspace, { foreignKey: "owner_user_id", as: "ownedWorkspaces", constraints: false });
  if (!Workspace.associations.owner) Workspace.belongsTo(User, { foreignKey: "owner_user_id", as: "owner", constraints: false });
  if (!Workspace.associations.members) Workspace.belongsToMany(User, {
    through: WorkspaceMember,
    foreignKey: "workspace_id",
    otherKey: "user_id",
    as: "members",
    constraints: false,
  });
  if (!User.associations.workspaces) User.belongsToMany(Workspace, {
    through: WorkspaceMember,
    foreignKey: "user_id",
    otherKey: "workspace_id",
    as: "workspaces",
    constraints: false,
  });
  if (!Workspace.associations.membershipRecords) Workspace.hasMany(WorkspaceMember, { foreignKey: "workspace_id", as: "membershipRecords", constraints: false });
  if (!WorkspaceMember.associations.workspace) WorkspaceMember.belongsTo(Workspace, { foreignKey: "workspace_id", as: "workspace", constraints: false });
  if (!User.associations.workspaceMemberships) User.hasMany(WorkspaceMember, { foreignKey: "user_id", as: "workspaceMemberships", constraints: false });
  if (!WorkspaceMember.associations.user) WorkspaceMember.belongsTo(User, { foreignKey: "user_id", as: "user", constraints: false });
  if (!User.associations.sessions) User.hasMany(AuthSession, { foreignKey: "user_id", as: "sessions", constraints: false });
  if (!AuthSession.associations.user) AuthSession.belongsTo(User, { foreignKey: "user_id", as: "user", constraints: false });

  // Supabase PostgreSQL: provider catalogue, models, test history and profiles.
  // created_by and AIProfile.workspace_id remain scalar user/workspace identifiers.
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

  // Provider Registry catalogue/version history shares the Supabase connection
  // with provider and model records. User IDs remain scalar identifiers.
  const ProviderRegistry = defineModel(prisma, "ProviderRegistry", "provider_registry", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    owner_user_id: { type: DataTypes.INTEGER, allowNull: true },
    legacy_provider_id: { type: DataTypes.INTEGER, allowNull: true },
    slug: { type: DataTypes.TEXT, allowNull: false },
    name: { type: DataTypes.TEXT, allowNull: false },
    company: { type: DataTypes.TEXT, allowNull: true },
    provider_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "cloud" },
    description: { type: DataTypes.TEXT, allowNull: true },
    website_url: { type: DataTypes.TEXT, allowNull: true },
    documentation_url: { type: DataTypes.TEXT, allowNull: true },
    lifecycle_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    source_verification_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNVERIFIED" },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const ProviderRegistryVersion = defineModel(prisma, "ProviderRegistryVersion", "provider_registry_versions", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    provider_registry_id: { type: DataTypes.TEXT, allowNull: false },
    version_type: { type: DataTypes.TEXT, allowNull: false },
    version_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    setup_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    documentation_url: { type: DataTypes.TEXT, allowNull: true },
    configuration_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    compatibility_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    availability_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNKNOWN" },
    running_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNKNOWN" },
    lifecycle_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    source_url: { type: DataTypes.TEXT, allowNull: true },
    source_verification_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNVERIFIED" },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const ProviderVersionDetails = defineModel(prisma, "ProviderVersionDetails", "provider_version_details", {
    version_id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    details_json: { type: DataTypes.TEXT, allowNull: false },
    generation_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNVERIFIED" },
    generated_by: { type: DataTypes.INTEGER, allowNull: true },
    generated_at: { type: DataTypes.TEXT, allowNull: true },
    updated_by: { type: DataTypes.INTEGER, allowNull: true },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const ProviderVersionDetailsHistory = defineModel(prisma, "ProviderVersionDetailsHistory", "provider_version_details_history", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    version_id: { type: DataTypes.TEXT, allowNull: false },
    details_json: { type: DataTypes.TEXT, allowNull: false },
    generation_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "UNVERIFIED" },
    change_type: { type: DataTypes.TEXT, allowNull: false },
    changed_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const ProviderRegistryReference = defineModel(prisma, "ProviderRegistryReference", "provider_registry_references", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    provider_registry_id: { type: DataTypes.TEXT, allowNull: false },
    version_registry_id: { type: DataTypes.TEXT, allowNull: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    reference_type: { type: DataTypes.TEXT, allowNull: false },
    reference_key: { type: DataTypes.TEXT, allowNull: false },
    is_active: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const ProviderRegistryRegenerationRun = defineModel(prisma, "ProviderRegistryRegenerationRun", "provider_registry_regeneration_runs", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PREVIEW" },
    preview_json: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    applied_at: { type: DataTypes.TEXT, allowNull: true },
  });

  ProviderRegistry.hasMany(ProviderRegistryVersion, {
    foreignKey: "provider_registry_id",
    as: "versions",
  });
  ProviderRegistryVersion.belongsTo(ProviderRegistry, {
    foreignKey: "provider_registry_id",
    as: "provider",
  });
  ProviderRegistryVersion.hasOne(ProviderVersionDetails, {
    foreignKey: "version_id",
    as: "details",
  });
  ProviderVersionDetails.belongsTo(ProviderRegistryVersion, {
    foreignKey: "version_id",
    as: "version",
  });
  ProviderRegistryVersion.hasMany(ProviderVersionDetailsHistory, {
    foreignKey: "version_id",
    as: "detailsHistory",
  });
  ProviderVersionDetailsHistory.belongsTo(ProviderRegistryVersion, {
    foreignKey: "version_id",
    as: "version",
  });
  ProviderRegistry.hasMany(ProviderRegistryReference, {
    foreignKey: "provider_registry_id",
    as: "references",
  });
  ProviderRegistryReference.belongsTo(ProviderRegistry, {
    foreignKey: "provider_registry_id",
    as: "provider",
  });
  ProviderRegistryVersion.hasMany(ProviderRegistryReference, {
    foreignKey: "version_registry_id",
    as: "references",
  });
  ProviderRegistryReference.belongsTo(ProviderRegistryVersion, {
    foreignKey: "version_registry_id",
    as: "version",
  });

  if (!AIProvider.associations.models) {
    AIProvider.hasMany(AIModel, { foreignKey: "provider_id", as: "models" });
  }
  if (!AIModel.associations.provider) {
    AIModel.belongsTo(AIProvider, { foreignKey: "provider_id", as: "provider" });
  }
  if (!AIModel.associations.testLogs) {
    AIModel.hasMany(AIModelTestLog, { foreignKey: "model_id", as: "testLogs" });
  }
  if (!AIModelTestLog.associations.model) {
    AIModelTestLog.belongsTo(AIModel, { foreignKey: "model_id", as: "model" });
  }
  if (!AIProvider.associations.profiles) {
    AIProvider.hasMany(AIProfile, { foreignKey: "provider_id", as: "profiles" });
  }
  if (!AIProfile.associations.provider) {
    AIProfile.belongsTo(AIProvider, { foreignKey: "provider_id", as: "provider" });
  }

  // Supabase PostgreSQL: audit history uses scalar actor_user_id references.
  const AuditLog = defineModel(supabase, "AuditLog", "audit_logs", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    actor_user_id: { type: DataTypes.INTEGER, allowNull: true },
    action: { type: DataTypes.TEXT, allowNull: false },
    entity_type: { type: DataTypes.TEXT, allowNull: false },
    entity_id: { type: DataTypes.TEXT, allowNull: true },
    outcome: { type: DataTypes.TEXT, allowNull: false, defaultValue: "SUCCESS" },
    metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  // Supabase PostgreSQL: conversations and messages. user_id/profile_id remain
  // scalar identifiers; conversation_id is the local message relationship.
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
    attachments: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    idempotency_key: { type: DataTypes.TEXT, allowNull: true },
    processing_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "completed" },
    processing_error: { type: DataTypes.TEXT, allowNull: true },
    provider: { type: DataTypes.TEXT, allowNull: true },
    model: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  // Supabase PostgreSQL: approvals, settings, knowledge, storage,
  // notifications and audit history. User/actor IDs remain scalar identifiers.
  const ApprovalRequest = defineModel(supabase, "ApprovalRequest", "approval_requests", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    request_type: { type: DataTypes.TEXT, allowNull: false },
    requested_by_type: { type: DataTypes.TEXT, allowNull: false },
    requested_by_id: { type: DataTypes.TEXT, allowNull: false },
    target_json: { type: DataTypes.TEXT, allowNull: false },
    action_json: { type: DataTypes.TEXT, allowNull: false },
    plan_json: { type: DataTypes.TEXT, allowNull: false },
    plan_version: { type: DataTypes.INTEGER, allowNull: false },
    plan_hash: { type: DataTypes.TEXT, allowNull: false },
    risk_level: { type: DataTypes.TEXT, allowNull: false },
    required_permissions_json: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    expires_at: { type: DataTypes.TEXT, allowNull: false },
    decision_json: { type: DataTypes.TEXT, allowNull: true },
    execution_json: { type: DataTypes.TEXT, allowNull: true },
    expired_at: { type: DataTypes.TEXT, allowNull: true },
    invalidated_at: { type: DataTypes.TEXT, allowNull: true },
    created_record_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const ApprovalEvent = defineModel(supabase, "ApprovalEvent", "approval_events", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    approval_request_id: { type: DataTypes.TEXT, allowNull: false },
    event_type: { type: DataTypes.TEXT, allowNull: false },
    actor_type: { type: DataTypes.TEXT, allowNull: false },
    actor_id: { type: DataTypes.TEXT, allowNull: false },
    details_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AdminSetting = defineModel(supabase, "AdminSetting", "admin_settings", {
    setting_key: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    setting_value: { type: DataTypes.TEXT, allowNull: false },
    value_type: { type: DataTypes.TEXT, allowNull: false },
    category: { type: DataTypes.TEXT, allowNull: false, defaultValue: "GENERAL" },
    updated_by: { type: DataTypes.INTEGER, allowNull: true },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const UserSetting = defineModel(supabase, "UserSetting", "user_settings", {
    user_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    settings_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const UserSettingHistory = defineModel(supabase, "UserSettingHistory", "user_settings_history", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    version: { type: DataTypes.INTEGER, allowNull: false },
    changed_keys_json: { type: DataTypes.TEXT, allowNull: false },
    previous_settings_json: { type: DataTypes.TEXT, allowNull: false },
    current_settings_json: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const KnowledgeDocument = defineModel(supabase, "KnowledgeDocument", "knowledge_documents", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.TEXT, allowNull: false },
    source_type: { type: DataTypes.TEXT, allowNull: false },
    source_url: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "DRAFT" },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    reviewed_by: { type: DataTypes.INTEGER, allowNull: true },
    published_at: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    source_name: { type: DataTypes.TEXT, allowNull: true },
  });

  const KnowledgeDocumentVersion = defineModel(supabase, "KnowledgeDocumentVersion", "knowledge_document_versions", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    document_id: { type: DataTypes.INTEGER, allowNull: false },
    version_number: { type: DataTypes.INTEGER, allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    content_hash: { type: DataTypes.TEXT, allowNull: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    review_note: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const KnowledgeChunk = defineModel(supabase, "KnowledgeChunk", "knowledge_chunks", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    version_id: { type: DataTypes.INTEGER, allowNull: false },
    document_id: { type: DataTypes.INTEGER, allowNull: false },
    chunk_index: { type: DataTypes.INTEGER, allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const KnowledgeChunkEmbedding = defineModel(supabase, "KnowledgeChunkEmbedding", "knowledge_chunk_embeddings", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    chunk_id: { type: DataTypes.INTEGER, allowNull: false },
    document_id: { type: DataTypes.INTEGER, allowNull: false },
    version_id: { type: DataTypes.INTEGER, allowNull: false },
    provider: { type: DataTypes.TEXT, allowNull: false },
    model: { type: DataTypes.TEXT, allowNull: false },
    dimensions: { type: DataTypes.INTEGER, allowNull: false },
    embedding_json: { type: DataTypes.TEXT, allowNull: false },
    content_hash: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const StorageProviderAccount = defineModel(supabase, "StorageProviderAccount", "storage_provider_accounts", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    provider_key: { type: DataTypes.TEXT, allowNull: false },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    storage_kind: { type: DataTypes.TEXT, allowNull: false, defaultValue: "object" },
    connection_status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "unknown" },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    quota_bytes: { type: DataTypes.BIGINT, allowNull: true },
    used_bytes: { type: DataTypes.BIGINT, allowNull: true },
    quota_source: { type: DataTypes.TEXT, allowNull: true },
    usage_source: { type: DataTypes.TEXT, allowNull: true },
    last_checked_at: { type: DataTypes.TEXT, allowNull: true },
    metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const StorageAllocationBucket = defineModel(supabase, "StorageAllocationBucket", "storage_allocation_buckets", {
    id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    bucket_key: { type: DataTypes.TEXT, allowNull: false, unique: true },
    display_name: { type: DataTypes.TEXT, allowNull: false },
    purpose: { type: DataTypes.TEXT, allowNull: false },
    resource_type: { type: DataTypes.TEXT, allowNull: false },
    scope_type: { type: DataTypes.TEXT, allowNull: false, defaultValue: "shared" },
    scope_key: { type: DataTypes.TEXT, allowNull: true },
    provider_account_id: { type: DataTypes.TEXT, allowNull: true },
    allocated_bytes: { type: DataTypes.BIGINT, allowNull: true },
    used_bytes: { type: DataTypes.BIGINT, allowNull: true },
    usage_source: { type: DataTypes.TEXT, allowNull: false, defaultValue: "application_tracked" },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const StorageUsageSnapshot = defineModel(supabase, "StorageUsageSnapshot", "storage_usage_snapshots", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    provider_account_id: { type: DataTypes.TEXT, allowNull: false },
    quota_bytes: { type: DataTypes.BIGINT, allowNull: true },
    used_bytes: { type: DataTypes.BIGINT, allowNull: true },
    connection_status: { type: DataTypes.TEXT, allowNull: false },
    source: { type: DataTypes.TEXT, allowNull: false },
    captured_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AdminNotification = defineModel(supabase, "AdminNotification", "admin_notifications", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    notification_type: { type: DataTypes.TEXT, allowNull: false },
    title: { type: DataTypes.TEXT, allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    is_read: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    read_at: { type: DataTypes.TEXT, allowNull: true },
  });

  const AdminNotificationPreference = defineModel(supabase, "AdminNotificationPreference", "admin_notification_preferences", {
    user_id: { type: DataTypes.INTEGER, primaryKey: true, allowNull: false },
    notification_type: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    muted_until: { type: DataTypes.TEXT, allowNull: true },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
  });

  const AdminNotificationOutbox = defineModel(supabase, "AdminNotificationOutbox", "admin_notification_outbox", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    event_key: { type: DataTypes.TEXT, allowNull: false, unique: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    notification_type: { type: DataTypes.TEXT, allowNull: false },
    title: { type: DataTypes.TEXT, allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "PENDING" },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    next_attempt_at: { type: DataTypes.TEXT, allowNull: false },
    last_error: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    delivered_at: { type: DataTypes.TEXT, allowNull: true },
    suppressed_at: { type: DataTypes.TEXT, allowNull: true },
  });

  const GroundingReportSchedule = defineModel(supabase, "GroundingReportSchedule", "grounding_report_schedules", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    frequency: { type: DataTypes.TEXT, allowNull: false },
    run_at_utc: { type: DataTypes.TEXT, allowNull: false },
    day_of_week: { type: DataTypes.INTEGER, allowNull: true },
    day_of_month: { type: DataTypes.INTEGER, allowNull: true },
    is_enabled: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    next_run_at: { type: DataTypes.TEXT, allowNull: false },
    last_run_at: { type: DataTypes.TEXT, allowNull: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    created_at: { type: DataTypes.TEXT, allowNull: false },
    updated_at: { type: DataTypes.TEXT, allowNull: false },
    notify_in_app: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  });

  const GroundingReportRun = defineModel(supabase, "GroundingReportRun", "grounding_report_runs", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    schedule_id: { type: DataTypes.INTEGER, allowNull: false },
    period_start: { type: DataTypes.TEXT, allowNull: false },
    period_end: { type: DataTypes.TEXT, allowNull: false },
    report_json: { type: DataTypes.TEXT, allowNull: false },
    created_at: { type: DataTypes.TEXT, allowNull: false },
  });

  GroundingReportSchedule.hasMany(GroundingReportRun, { foreignKey: "schedule_id", as: "runs" });
  GroundingReportRun.belongsTo(GroundingReportSchedule, { foreignKey: "schedule_id", as: "schedule" });
  if (!ApprovalRequest.associations.events) ApprovalRequest.hasMany(ApprovalEvent, { foreignKey: "approval_request_id", as: "events", constraints: false });
  if (!ApprovalEvent.associations.request) ApprovalEvent.belongsTo(ApprovalRequest, { foreignKey: "approval_request_id", as: "request", constraints: false });
  KnowledgeDocument.hasMany(KnowledgeDocumentVersion, { foreignKey: "document_id", as: "versions" });
  KnowledgeDocumentVersion.belongsTo(KnowledgeDocument, { foreignKey: "document_id", as: "document" });
  KnowledgeDocumentVersion.hasMany(KnowledgeChunk, { foreignKey: "version_id", as: "chunks" });
  KnowledgeChunk.belongsTo(KnowledgeDocumentVersion, { foreignKey: "version_id", as: "version" });
  KnowledgeDocument.hasMany(KnowledgeChunk, { foreignKey: "document_id", as: "chunks" });
  KnowledgeChunk.belongsTo(KnowledgeDocument, { foreignKey: "document_id", as: "document" });
  KnowledgeChunk.hasMany(KnowledgeChunkEmbedding, { foreignKey: "chunk_id", as: "embeddings" });
  KnowledgeChunkEmbedding.belongsTo(KnowledgeChunk, { foreignKey: "chunk_id", as: "chunk" });
  StorageProviderAccount.hasMany(StorageAllocationBucket, { foreignKey: "provider_account_id", as: "allocations" });
  StorageAllocationBucket.belongsTo(StorageProviderAccount, { foreignKey: "provider_account_id", as: "providerAccount" });
  StorageProviderAccount.hasMany(StorageUsageSnapshot, { foreignKey: "provider_account_id", as: "usageSnapshots" });
  StorageUsageSnapshot.belongsTo(StorageProviderAccount, { foreignKey: "provider_account_id", as: "providerAccount" });

  if (!Conversation.associations.messages) Conversation.hasMany(Message, { foreignKey: "conversation_id", as: "messages" });
  if (!Message.associations.conversation) Message.belongsTo(Conversation, { foreignKey: "conversation_id", as: "conversation" });

  const classification = registerClassificationModels(supabase);

  const models = Object.freeze({
    neon: Object.freeze({ User, Role, Permission, RolePermission, Workspace, WorkspaceMember, AuthSession }),
    prisma: Object.freeze({
      AIProvider,
      AIModel,
      AIModelTestLog,
      AIProfile,
      ProviderRegistry,
      ProviderRegistryVersion,
      ProviderVersionDetails,
      ProviderVersionDetailsHistory,
      ProviderRegistryReference,
      ProviderRegistryRegenerationRun,
    }),
    supabase: Object.freeze({
      Conversation,
      Message,
      AuditLog,
      ApprovalRequest,
      ApprovalEvent,
      AdminSetting,
      UserSetting,
      UserSettingHistory,
      KnowledgeDocument,
      KnowledgeDocumentVersion,
      KnowledgeChunk,
      KnowledgeChunkEmbedding,
      StorageProviderAccount,
      StorageAllocationBucket,
      StorageUsageSnapshot,
      AdminNotification,
      AdminNotificationPreference,
      AdminNotificationOutbox,
      GroundingReportSchedule,
      GroundingReportRun,
      classification,
    }),
  });

  registeredModelSets.set(neon, {
    connections: { prisma, supabase },
    models,
  });
  return models;
}

export default registerApplicationModels;
