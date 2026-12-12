import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";
import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { Sequelize, DataTypes } from "sequelize";
import { createSqlitePullApplyEngine } from "./createSqlitePullApplyEngine.js";

const testEncryptionKey = Buffer.alloc(32, 8);

function setup() {
  const sqliteConnection = new Database(":memory:");
  sqliteConnection.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT)");
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  const User = sequelize.define("PullApplyUser", {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    email: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "users", timestamps: false });
  const engine = createSqlitePullApplyEngine({ sqliteConnection, modelsBySource: { neon: { User } }, encryptionKey: testEncryptionKey });
  return { sqliteConnection, sequelize, engine };
}

test("applies a new owned row and persists an owner/device cursor", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    const result = engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "1", eventId: "event-1", sourceDatabase: "neon", tableName: "users", operation: "UPSERT",
      payloadHash: "hash-1", primaryKey: { id: 7 }, record: { id: 7, name: "Mahesh", email: "m@example.test" },
    }], nextCursor: "1" });
    assert.deepEqual(result, { applied: 1, conflicts: 0, duplicates: 0, cursor: "1" });
    assert.deepEqual(sqliteConnection.prepare("SELECT * FROM users").get(), { id: 7, name: "Mahesh", email: "m@example.test" });
    assert.equal(engine.getPersistedCursor({ userId: 7, deviceId: "device-a" }), "1");
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("preserves a divergent local row and records a durable conflict", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    sqliteConnection.prepare("INSERT INTO users (id, name, email) VALUES (7, 'Local value', NULL)").run();
    const result = engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "2", eventId: "event-2", sourceDatabase: "neon", tableName: "users", operation: "UPDATE",
      payloadHash: "hash-2", primaryKey: { id: 7 }, record: { id: 7, name: "Remote value", email: null },
    }], nextCursor: "2" });
    assert.equal(result.conflicts, 1);
    assert.equal(sqliteConnection.prepare("SELECT name FROM users WHERE id = 7").get().name, "Local value");
    assert.equal(sqliteConnection.prepare("SELECT apply_status, conflict_reason FROM app_backup_sync_inbox").get().conflict_reason, "LOCAL_ROW_DIVERGED");
    assert.equal(engine.getPersistedCursor({ userId: 7, deviceId: "device-a" }), "2");
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("deduplicates previously applied events without changing the row", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    const event = { cursor: "3", eventId: "event-3", sourceDatabase: "neon", tableName: "users", operation: "UPSERT",
      payloadHash: "hash-3", primaryKey: { id: 7 }, record: { id: 7, name: "Remote", email: null } };
    engine.applyPage({ userId: 7, deviceId: "device-a", events: [event], nextCursor: "3" });
    const duplicate = engine.applyPage({ userId: 7, deviceId: "device-a", events: [event], nextCursor: "3" });
    assert.equal(duplicate.duplicates, 1);
    assert.equal(sqliteConnection.prepare("SELECT COUNT(*) AS count FROM app_backup_sync_inbox").get().count, 1);
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("does not advance the cursor when a page cannot be applied", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    assert.throws(() => engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "4", eventId: "bad-event", sourceDatabase: "neon", tableName: "not_allowed", operation: "UPSERT",
      primaryKey: { id: 7 }, record: { id: 7, name: "Remote" },
    }], nextCursor: "4" }), { code: "SQLITE_SYNC_TABLE_NOT_ALLOWED" });
    assert.equal(engine.getPersistedCursor({ userId: 7, deviceId: "device-a" }), "0");
    assert.equal(sqliteConnection.prepare("SELECT COUNT(*) AS count FROM app_backup_sync_inbox").get().count, 0);
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("rejects cross-user user records and never deletes an existing row", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    const crossUser = engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "5", eventId: "event-cross-user", sourceDatabase: "neon", tableName: "users", operation: "UPSERT",
      primaryKey: { id: 8 }, record: { id: 8, name: "Other user", email: null },
    }], nextCursor: "5" });
    assert.equal(crossUser.conflicts, 1);
    sqliteConnection.prepare("INSERT INTO users (id, name) VALUES (7, 'Keep me')").run();
    const deleted = engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "6", eventId: "event-delete", sourceDatabase: "neon", tableName: "users", operation: "DELETE",
      payloadHash: "delete-hash", primaryKey: { id: 7 }, record: null,
    }], nextCursor: "6" });
    assert.equal(deleted.conflicts, 1);
    assert.equal(sqliteConnection.prepare("SELECT name FROM users WHERE id = 7").get().name, "Keep me");
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("lists pending conflicts and applies an explicitly selected remote-wins resolution", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    sqliteConnection.prepare("INSERT INTO users (id, name, email) VALUES (7, 'Local value', NULL)").run();
    engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "7", eventId: "event-resolve-remote", sourceDatabase: "neon", tableName: "users", operation: "UPDATE",
      payloadHash: "hash-remote", primaryKey: { id: 7 }, record: { id: 7, name: "Remote value", email: "remote@example.test" },
    }], nextCursor: "7" });
    const [conflict] = engine.listConflicts({ userId: 7 });
    assert.equal(conflict.conflict_reason, "LOCAL_ROW_DIVERGED");
    const storedConflict = sqliteConnection.prepare("SELECT remote_record_json FROM app_backup_sync_conflicts WHERE conflict_id = ?").get(conflict.conflict_id);
    assert.equal(createSqlitePayloadCipher({ encryptionKey: testEncryptionKey }).isEncrypted(storedConflict.remote_record_json), true);
    const result = engine.resolveConflict({ userId: 7, conflictId: conflict.conflict_id, strategy: "REMOTE_WINS" });
    assert.equal(result.status, "REMOTE_WINS");
    assert.deepEqual(sqliteConnection.prepare("SELECT * FROM users WHERE id = 7").get(),
      { id: 7, name: "Remote value", email: "remote@example.test" });
    assert.equal(engine.listConflicts({ userId: 7 }).length, 0);
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("local-wins resolution preserves local data and prevents a second conflicting decision", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    sqliteConnection.prepare("INSERT INTO users (id, name, email) VALUES (7, 'Keep local', NULL)").run();
    engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "8", eventId: "event-resolve-local", sourceDatabase: "neon", tableName: "users", operation: "UPDATE",
      payloadHash: "hash-local", primaryKey: { id: 7 }, record: { id: 7, name: "Remote value", email: null },
    }], nextCursor: "8" });
    const [conflict] = engine.listConflicts({ userId: 7 });
    assert.equal(engine.resolveConflict({ userId: 7, conflictId: conflict.conflict_id, strategy: "LOCAL_WINS" }).status, "LOCAL_WINS");
    assert.equal(sqliteConnection.prepare("SELECT name FROM users WHERE id = 7").get().name, "Keep local");
    assert.equal(engine.listConflicts({ userId: 7 }).length, 0);
    assert.throws(() => engine.resolveConflict({ userId: 7, conflictId: conflict.conflict_id, strategy: "REMOTE_WINS" }),
      { code: "SQLITE_SYNC_CONFLICT_ALREADY_RESOLVED" });
  } finally { await sequelize.close(); sqliteConnection.close(); }
});

test("does not expose or resolve another user's conflicts", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    sqliteConnection.prepare("INSERT INTO users (id, name, email) VALUES (7, 'Local', NULL)").run();
    engine.applyPage({ userId: 7, deviceId: "device-a", events: [{
      cursor: "9", eventId: "event-private-conflict", sourceDatabase: "neon", tableName: "users", operation: "UPDATE",
      payloadHash: "hash-private", primaryKey: { id: 7 }, record: { id: 7, name: "Remote", email: null },
    }], nextCursor: "9" });
    const [conflict] = engine.listConflicts({ userId: 7 });
    assert.equal(engine.listConflicts({ userId: 8 }).length, 0);
    assert.throws(() => engine.resolveConflict({ userId: 8, conflictId: conflict.conflict_id, strategy: "REMOTE_WINS" }),
      { code: "SQLITE_SYNC_CONFLICT_NOT_FOUND" });
  } finally { await sequelize.close(); sqliteConnection.close(); }
});


test("registers nested model groups for remote pull application", async () => {
  const sqliteConnection = new Database(":memory:");
  sqliteConnection.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT)");
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  const User = sequelize.define("NestedPullUser", {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    email: { type: DataTypes.TEXT, allowNull: true },
  }, { tableName: "users", timestamps: false });
  const engine = createSqlitePullApplyEngine({
    sqliteConnection, encryptionKey: testEncryptionKey,
    modelsBySource: { supabase: { taskCollections: { identity: { User } } } },
  });
  try {
    const result = engine.applyPage({ userId: 21, deviceId: "nested-device", events: [{
      cursor: "1", eventId: "nested-model-event", sourceDatabase: "supabase", tableName: "users", operation: "UPSERT",
      primaryKey: { id: 21 }, record: { id: 21, name: "Nested", email: null },
    }], nextCursor: "1" });
    assert.equal(result.applied, 1);
    assert.equal(sqliteConnection.prepare("SELECT name FROM users WHERE id = 21").get().name, "Nested");
  } finally { await sequelize.close(); sqliteConnection.close(); }
});


test("applies a remote delete only when the local row still matches the supplied baseline", async () => {
  const { sqliteConnection, sequelize, engine } = setup();
  try {
    sqliteConnection.prepare("INSERT INTO users (id, name, email) VALUES (7, 'Same row', NULL)").run();
    const deleted = engine.applyPage({ userId: 7, deviceId: "device-delete", events: [{
      cursor: "1", eventId: "delete-matching-row", sourceDatabase: "neon", tableName: "users", operation: "DELETE",
      primaryKey: { id: 7 }, record: { id: 7, name: "Same row", email: null },
    }], nextCursor: "1" });
    assert.equal(deleted.applied, 1);
    assert.equal(sqliteConnection.prepare("SELECT COUNT(*) AS count FROM users WHERE id = 7").get().count, 0);

    sqliteConnection.prepare("INSERT INTO users (id, name, email) VALUES (7, 'Changed locally', NULL)").run();
    const conflict = engine.applyPage({ userId: 7, deviceId: "device-delete", events: [{
      cursor: "2", eventId: "delete-diverged-row", sourceDatabase: "neon", tableName: "users", operation: "DELETE",
      primaryKey: { id: 7 }, record: { id: 7, name: "Original remote", email: null },
    }], nextCursor: "2" });
    assert.equal(conflict.conflicts, 1);
    assert.equal(sqliteConnection.prepare("SELECT name FROM users WHERE id = 7").get().name, "Changed locally");
  } finally { await sequelize.close(); sqliteConnection.close(); }
});
