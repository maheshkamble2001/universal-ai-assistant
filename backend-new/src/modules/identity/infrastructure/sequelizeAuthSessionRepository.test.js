import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { createSequelizeAuthSessionRepository } from "./sequelizeAuthSessionRepository.js";

function setup() {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE auth_sessions (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT
    );
  `);
  const calls = [];
  const databaseRuntime = {
    async executeWriteWithBackup(options) {
      calls.push(options);
      const data = await options.executeSqliteFallback();
      return { data, mode: "fallback", mirror: options.mirror(data, "fallback") };
    },
  };
  const AuthSession = {
    async create() { throw new Error("Primary create must not run in fallback fixture."); },
    async update() { throw new Error("Primary update must not run in fallback fixture."); },
    async findOne() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async findAll() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async count() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
  };
  return { sqlite, calls, databaseRuntime, AuthSession };
}

test("creates an encrypted-sync-ready auth session in SQLite when Neon is offline", async () => {
  const { sqlite, calls, databaseRuntime, AuthSession } = setup();
  try {
    const repository = createSequelizeAuthSessionRepository({ AuthSession, databaseRuntime, sqliteConnection: sqlite });
    const session = {
      id: "session-1", user_id: 7, is_active: 1, created_at: "2026-12-12T00:00:00.000Z",
      expires_at: "2026-12-13T00:00:00.000Z", revoked_at: null,
    };
    assert.deepEqual(await repository.create(session), session);
    assert.deepEqual(sqlite.prepare("SELECT * FROM auth_sessions WHERE id = 'session-1'").get(), session);
    assert.equal(calls[0].primaryDatabase, "neon");
    assert.equal(calls[0].writeOperation, "INSERT");
    assert.deepEqual(calls[0].mirror(session, "fallback"), {
      operation: "INSERT", record: session, ownerUserId: 7,
    });
  } finally { sqlite.close(); }
});

test("revokes an active SQLite auth session when Neon is offline", async () => {
  const { sqlite, calls, databaseRuntime, AuthSession } = setup();
  try {
    sqlite.prepare("INSERT INTO auth_sessions VALUES (?, ?, ?, ?, ?, ?)").run(
      "session-2", 8, 1, "2026-12-12T00:00:00.000Z", "2026-12-13T00:00:00.000Z", null,
    );
    const repository = createSequelizeAuthSessionRepository({ AuthSession, databaseRuntime, sqliteConnection: sqlite });
    assert.equal(await repository.revoke("session-2", "2026-12-12T01:00:00.000Z"), 1);
    assert.deepEqual(sqlite.prepare("SELECT is_active, revoked_at FROM auth_sessions WHERE id = 'session-2'").get(), {
      is_active: 0, revoked_at: "2026-12-12T01:00:00.000Z",
    });
    assert.equal(calls[0].writeOperation, "UPDATE");
    assert.equal(calls[0].ownerUserId, 8);
  } finally { sqlite.close(); }
});


test("validates and lists active sessions from SQLite during a Neon outage", async () => {
  const { sqlite, databaseRuntime, AuthSession } = setup();
  try {
    sqlite.prepare("INSERT INTO auth_sessions VALUES (?, ?, ?, ?, ?, ?)").run(
      "session-read", 15, 1, "2026-12-12T00:00:00.000Z", "2026-12-13T00:00:00.000Z", null,
    );
    const repository = createSequelizeAuthSessionRepository({ AuthSession, databaseRuntime, sqliteConnection: sqlite });
    assert.deepEqual(await repository.findActive("session-read", 15), {
      id: "session-read", user_id: 15, expires_at: "2026-12-13T00:00:00.000Z",
    });
    assert.equal(await repository.countActive(), 1);
    assert.equal((await repository.listActiveForUser(15)).length, 1);
  } finally { sqlite.close(); }
});
