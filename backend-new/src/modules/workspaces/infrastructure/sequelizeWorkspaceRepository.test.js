import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { createSequelizeWorkspaceRepository } from "./sequelizeWorkspaceRepository.js";

function setupSqlite() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, full_name TEXT, email TEXT);
    INSERT INTO users VALUES (7, 'Workspace Owner', 'owner@example.com');
    CREATE TABLE workspaces (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
      owner_user_id INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE workspace_members (
      workspace_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
      membership_role TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY (workspace_id, user_id)
    );
  `);
  return sqlite;
}

test("creates workspace and owner membership atomically in SQLite when Neon is offline", async () => {
  const sqlite = setupSqlite();
  const calls = [];
  const sequelize = { async transaction(work) { throw Object.assign(new Error("Neon offline"), { code: "ECONNREFUSED" }); } };
  const Workspace = { async findOne() { throw Object.assign(new Error("Neon offline"), { code: "ECONNREFUSED" }); } };
  const WorkspaceMember = {};
  const User = {};
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      const mirrors = options.mirror(data, "fallback");
      return { data, mode: "fallback", mirrors };
    },
  };
  try {
    const repository = createSequelizeWorkspaceRepository({ sequelize, Workspace, WorkspaceMember, User, databaseRuntime, sqliteConnection: sqlite });
    const created = await repository.create({ name: "Offline Team", ownerUserId: 7 });
    assert.equal(created.name, "Offline Team");
    assert.equal(created.owner_user_id, 7);
    assert.equal(created.owner_name, "Workspace Owner");
    assert.equal(created.member_count, 1);
    assert.ok(created.id < 0, "offline workspace IDs use a negative namespace to avoid colliding with server-generated positive IDs");
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM workspaces").get().count, 1);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM workspace_members").get().count, 1);
    assert.equal(calls[0].writeOperation, "BATCH_INSERT");
    assert.equal(calls[0].payload.__sqliteBatch, true);
    assert.equal(calls[0].payload.records.length, 2);
    assert.deepEqual(calls[0].mirror(calls[0].payload, "fallback"), []);
    assert.deepEqual(calls[0].mirror({ records: [
      { tableName: "workspaces", record: { id: created.id, name: created.name, slug: created.slug, owner_user_id: 7, created_at: created.created_at, updated_at: created.updated_at } },
      { tableName: "workspace_members", record: { workspace_id: created.id, user_id: 7, membership_role: "OWNER", created_at: created.created_at } },
    ] }, "fallback").map(item => item.tableName), ["workspaces", "workspace_members"]);
  } finally { sqlite.close(); }
});

test("rolls back workspace row if owner membership cannot be inserted locally", async () => {
  const sqlite = setupSqlite();
  sqlite.exec("CREATE TRIGGER reject_owner_membership BEFORE INSERT ON workspace_members BEGIN SELECT RAISE(ABORT, 'membership rejected'); END;");
  const sequelize = { async transaction() { throw Object.assign(new Error("Neon offline"), { code: "ECONNREFUSED" }); } };
  const databaseRuntime = { async executeWriteWithBackup(options) { return options.executeSqliteFallback(); } };
  try {
    const repository = createSequelizeWorkspaceRepository({
      sequelize, Workspace: { async findOne() { return null; } }, WorkspaceMember: {}, User: {},
      databaseRuntime, sqliteConnection: sqlite,
    });
    await assert.rejects(repository.create({ name: "Must Roll Back", ownerUserId: 7 }));
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM workspaces").get().count, 0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM workspace_members").get().count, 0);
  } finally { sqlite.close(); }
});
