import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { createSequelizeUserRepository } from "./sequelizeUserRepository.js";

function setup() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL,
      password_hash TEXT NOT NULL, role_id INTEGER NOT NULL, is_master_admin INTEGER NOT NULL,
      is_active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    INSERT INTO users VALUES (8, 'Existing User', 'user@example.com', 'hash', 2, 0, 1, '2026-01-01', '2026-01-01');
  `);
  const calls = [];
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      const mirror = options.mirror(data, "fallback");
      return { data, mode: "fallback", mirror };
    },
  };
  const User = {
    async findByPk() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async findOne() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async findAndCountAll() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async update() { throw new Error("Primary update must not be reached in this fixture."); },
  };
  return { sqlite, calls, User, databaseRuntime };
}

test("updates a user profile through SQLite when the primary database is offline", async () => {
  const { sqlite, calls, User, databaseRuntime } = setup();
  try {
    const repository = createSequelizeUserRepository({ User, databaseRuntime, sqliteConnection: sqlite, primaryDatabase: "neon" });
    assert.equal(await repository.updateProfile(8, { name: "Updated User" }), true);
    assert.equal(sqlite.prepare("SELECT full_name FROM users WHERE id = 8").get().full_name, "Updated User");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].writeOperation, "UPDATE");
    assert.equal(calls[0].tableName, "users");
    assert.deepEqual(calls[0].mirror({ 0: 1 }, "fallback"), {
      operation: "UPDATE",
      record: {
        id: 8, full_name: "Updated User", email: "user@example.com", password_hash: "hash",
        role_id: 2, is_master_admin: 0, is_active: 1, created_at: "2026-01-01",
        updated_at: calls[0].payload.updated_at,
      },
      ownerUserId: 8,
    });
  } finally { sqlite.close(); }
});

test("updates a user's active status through SQLite and protects Master Admin rows", async () => {
  const { sqlite, calls, User, databaseRuntime } = setup();
  try {
    const repository = createSequelizeUserRepository({ User, databaseRuntime, sqliteConnection: sqlite, primaryDatabase: "neon" });
    assert.equal(await repository.setActiveStatus(8, false), true);
    assert.equal(sqlite.prepare("SELECT is_active FROM users WHERE id = 8").get().is_active, 0);
    assert.equal(await repository.setActiveStatus(1, false), false);
    assert.equal(calls.length, 1);
  } finally { sqlite.close(); }
});


test("serves user lookup and paginated listing from SQLite during a Neon outage", async () => {
  const { sqlite, User, databaseRuntime } = setup();
  try {
    const repository = createSequelizeUserRepository({ User, databaseRuntime, sqliteConnection: sqlite, primaryDatabase: "neon" });
    assert.equal((await repository.findByEmail("USER@example.com", { includePassword: true })).id, 8);
    assert.equal((await repository.findById(8)).full_name, "Existing User");
    const result = await repository.list({ search: "existing", status: "active", limit: 10, offset: 0 });
    assert.equal(result.count, 1);
    assert.equal(result.rows[0].email, "user@example.com");
  } finally { sqlite.close(); }
});
