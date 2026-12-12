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
  const Workspace = {
    async findOne() { throw Object.assign(new Error("Neon offline"), { code: "ECONNREFUSED" }); },
    async findAndCountAll() { throw Object.assign(new Error("Neon offline"), { code: "ECONNREFUSED" }); },
  };
  const WorkspaceMember = {};
  const User = {};
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      const mirrors = options.mirror(data, "fallback");
      options.resolvedMirrors = mirrors;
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
    assert.equal(calls[0].writeOperation, "INSERT");
    assert.equal(calls[0].payload.__sqliteBatch, true);
    assert.equal(calls[0].payload.records.length, 2);
    assert.deepEqual(calls[0].resolvedMirrors.map(item => item.tableName), ["workspaces", "workspace_members"]);
    assert.equal(calls[0].resolvedMirrors.every(item => item.ownerUserId === 7), true);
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


test("lists and searches workspaces from SQLite when Neon is offline", async () => {
  const sqlite = setupSqlite();
  const sequelize = {};
  const Workspace = {
    async findAndCountAll() { throw Object.assign(new Error("Neon offline"), { code: "ECONNREFUSED" }); },
  };
  const repository = createSequelizeWorkspaceRepository({
    sequelize, Workspace, WorkspaceMember: {}, User: {}, sqliteConnection: sqlite,
  });
  try {
    sqlite.prepare("INSERT INTO workspaces VALUES (?, ?, ?, ?, ?, ?)").run(
      -22, "Offline Design Team", "offline-design-team", 7, "2026-12-12T00:00:00.000Z", "2026-12-12T00:00:00.000Z",
    );
    sqlite.prepare("INSERT INTO workspace_members VALUES (?, ?, ?, ?)").run(
      -22, 7, "OWNER", "2026-12-12T00:00:00.000Z",
    );
    const result = await repository.list({ limit: 10, offset: 0, search: "design" });
    assert.equal(result.count, 1);
    assert.equal(result.rows[0].name, "Offline Design Team");
    assert.equal(result.rows[0].owner_name, "Workspace Owner");
    assert.equal(result.rows[0].member_count, 1);
  } finally { sqlite.close(); }
});
