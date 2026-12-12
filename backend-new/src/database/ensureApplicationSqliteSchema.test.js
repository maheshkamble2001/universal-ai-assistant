import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { Sequelize } from "sequelize";
import { registerApplicationModels } from "./models/registerApplicationModels.js";
import { ensureApplicationSqliteSchema } from "./ensureApplicationSqliteSchema.js";
import { registerSqliteSyncModels } from "../modules/sqlite-sync/infrastructure/registerSqliteSyncModels.js";
import { registerAIModelManagementModels } from "../modules/provider-management/infrastructure/registerAIModelManagementModels.js";
import { registerProviderRegistryModels } from "../modules/provider-registry/infrastructure/registerProviderRegistryModels.js";
import { registerTaskCollectionModels } from "../modules/task-collections/infrastructure/registerTaskCollectionModels.js";
import { registerNotificationModels } from "../modules/notifications/infrastructure/registerNotificationModels.js";
import { registerWorkspaceModels } from "../modules/workspaces/infrastructure/registerWorkspaceModels.js";

function models() {
  const options = { logging: false, dialect: "postgres" };
  const neon = new Sequelize("postgres://schema:only@127.0.0.1/schema", options);
  const prisma = new Sequelize("postgres://schema:only@127.0.0.1/schema", options);
  const supabase = new Sequelize("postgres://schema:only@127.0.0.1/schema", options);
  return {
    groups: (() => {
      const application = registerApplicationModels({ neon, prisma, supabase });
      const workspace = registerWorkspaceModels(neon, { User: application.neon.User });
      return {
        ...application,
        neon: { ...application.neon, ...workspace },
        prisma: { ...application.prisma, ...registerAIModelManagementModels(prisma), ...registerProviderRegistryModels(prisma) },
        supabase: {
          ...application.supabase,
          taskCollections: registerTaskCollectionModels(supabase),
          notifications: registerNotificationModels(supabase),
          sqliteSync: registerSqliteSyncModels(supabase),
        },
      };
    })(),
    close: () => Promise.all([neon.close(), prisma.close(), supabase.close()]),
  };
}

test("creates all registered application tables additively and is repeatable", async () => {
  const db = new Database(":memory:");
  const registry = models();
  try {
    const first = ensureApplicationSqliteSchema(db, registry.groups);
    const second = ensureApplicationSqliteSchema(db, registry.groups);
    const tables = new Set(db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    ).all().map((row) => row.name));

    assert.ok(first.tableCount >= 60);
    assert.ok(tables.has("auth_sessions"));
    assert.ok(tables.has("workspaces"));
    assert.ok(tables.has("workspace_members"));
    assert.ok(tables.has("conversations"));
    assert.ok(tables.has("messages"));
    assert.ok(tables.has("ai_providers"));
    assert.ok(tables.has("ai_models"));
    assert.ok(tables.has("classification_type_values"));
    assert.ok(tables.has("classification_management_registry"));
    assert.ok(tables.has("task_collections"));
    assert.ok(tables.has("tasks"));
    assert.ok(tables.has("task_contexts"));
    assert.ok(tables.has("ai_provider_reporting_credentials"));
    assert.ok(tables.has("provider_registry"));
    assert.ok(tables.has("admin_notifications"));
    assert.ok(tables.has("app_sqlite_sync_devices"));
    assert.ok(tables.has("app_sqlite_sync_events"));
    assert.equal(second.addedColumns.length, 0);
    assert.equal(second.tableCount, first.tableCount);
  } finally {
    await registry.close();
    db.close();
  }
});

test("preserves existing SQLite rows and adds only a missing nullable column", async () => {
  const db = new Database(":memory:");
  const registry = models();
  try {
    db.exec(`
      CREATE TABLE conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL DEFAULT 'New Chat',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO conversations (user_id, title) VALUES (7, 'keep this row');
    `);

    const result = ensureApplicationSqliteSchema(db, registry.groups);
    const row = db.prepare("SELECT * FROM conversations WHERE id = 1").get();
    const columns = db.pragma("table_info(conversations)").map((column) => column.name);

    assert.equal(row.title, "keep this row");
    assert.equal(row.user_id, 7);
    assert.ok(columns.includes("profile_id"));
    assert.ok(result.addedColumns.includes("conversations.profile_id"));
  } finally {
    await registry.close();
    db.close();
  }
});
