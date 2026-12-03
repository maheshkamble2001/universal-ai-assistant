import db from "./database.js";
import { initializeApprovalSchema } from "../modules/approvals/infrastructure/approvalSchema.js";
import { initializeAiProviderSchema } from "../database/schema/aiProviderSchema.js";
import { initializeFeatureRegistrySchema } from "../database/schema/featureRegistrySchema.js";
import { initializeAuditLogSchema } from "../database/schema/auditLogSchema.js";
import { initializeAdminSettingsSchema } from "../database/schema/adminSettingsSchema.js";
import { initializeAIOperationsSchema } from "../database/schema/aiOperationsSchema.js";
import { initializeDiagnosticSchema } from "../database/schema/diagnosticSchema.js";
import { initializeAIEvaluationSchema } from "../database/schema/aiEvaluationSchema.js";
import { initializeKnowledgeSchema } from "../database/schema/knowledgeSchema.js";
import { initializeGroundingReportSchema } from "../modules/admin/services/groundingReportService.js";
import { initializeUserSettingsSchema } from "../database/schema/userSettingsSchema.js";
import { initializeStorageSchema } from "../database/schema/storageSchema.js";

const initializeDatabase = db.transaction(() => {
  initializeAiProviderSchema(db);
  initializeFeatureRegistrySchema(db);
  initializeAuditLogSchema(db);
  initializeAdminSettingsSchema(db);
  initializeUserSettingsSchema(db);
  initializeStorageSchema(db);

  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id INTEGER NOT NULL,
      permission_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (role_id, permission_id),
      FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
      FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      is_master_admin INTEGER NOT NULL DEFAULT 0
        CHECK (is_master_admin IN (0, 1)),
      is_active INTEGER NOT NULL DEFAULT 1
        CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_single_master_admin
    ON users(is_master_admin)
    WHERE is_master_admin = 1;

    CREATE TABLE IF NOT EXISTS workspaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      owner_user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_user_id)
        REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS workspace_members (
      workspace_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      membership_role TEXT NOT NULL DEFAULT 'MEMBER'
        CHECK (membership_role IN ('OWNER', 'MEMBER')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (workspace_id, user_id),
      FOREIGN KEY (workspace_id)
        REFERENCES workspaces(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    );

    
CREATE TABLE IF NOT EXISTS ai_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  workspace_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  provider_id INTEGER NOT NULL,
  model TEXT NOT NULL,
  system_instructions TEXT NOT NULL DEFAULT '',

  is_enabled INTEGER NOT NULL DEFAULT 0
    CHECK (is_enabled IN (0, 1)),

  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  UNIQUE (workspace_id, name),

  FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE CASCADE,

  FOREIGN KEY (provider_id)
    REFERENCES ai_providers(id)
    ON DELETE RESTRICT,

  FOREIGN KEY (created_by)
    REFERENCES users(id)
    ON DELETE SET NULL
);


    CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT 'New Chat',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_conversations_user_updated
ON conversations(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL,
  role TEXT NOT NULL
    CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (conversation_id)
    REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
ON messages(conversation_id, created_at, id);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
    CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user
ON auth_sessions(user_id);
  `);

  const insertRole = db.prepare(`
    INSERT OR IGNORE INTO roles (name, description)
    VALUES (?, ?)
  `);

  insertRole.run("MASTER_ADMIN", "Full system administration access");

  insertRole.run("USER", "Standard user access");

  const insertPermission = db.prepare(`
    INSERT OR IGNORE INTO permissions (name, description)
    VALUES (?, ?)
  `);

  const permissions = [
    ["users.read", "View user accounts"],
    ["users.manage", "Create and manage user accounts"],
    ["workspaces.manage", "Manage workspaces"],
    ["ai.providers.manage", "Configure AI providers and models"],
    ["features.manage", "Manage available AI features"],
    ["requests.review", "Review feature and access requests"],
    ["audit_logs.read", "View audit logs"],
  ];

  for (const [name, description] of permissions) {
    insertPermission.run(name, description);
  }

  const adminRole = db
    .prepare("SELECT id FROM roles WHERE name = ?")
    .get("MASTER_ADMIN");

  const allPermissions = db.prepare("SELECT id FROM permissions").all();

  const assignPermission = db.prepare(`
    INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
    VALUES (?, ?)
  `);

  for (const permission of allPermissions) {
    assignPermission.run(adminRole.id, permission.id);
  }
});

initializeDatabase();
initializeApprovalSchema(db);
initializeAIOperationsSchema(db);
initializeDiagnosticSchema(db);
initializeAIEvaluationSchema(db);
initializeKnowledgeSchema(db);
initializeGroundingReportSchema(db);

console.log("Database schema initialized successfully.");

export default initializeDatabase;
