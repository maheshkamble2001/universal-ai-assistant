import Database from "better-sqlite3";
import test from "node:test";
import assert from "node:assert/strict";
import { createSqliteRecordMirror } from "./createSqliteRecordMirror.js";

test("mirrors inserts and updates idempotently without deleting unrelated rows", () => {
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL, profile_json TEXT)");
  sqlite.prepare("INSERT INTO users (id, email) VALUES (2, 'keep@example.com')").run();
  const mirror = createSqliteRecordMirror({ sqlite });
  try {
    mirror.upsert({ tableName: "users", record: { id: 1, email: "a@example.com", profile_json: { theme: "dark" } } });
    mirror.upsert({ tableName: "users", record: { id: 1, email: "new@example.com" } });
    assert.deepEqual(sqlite.prepare("SELECT * FROM users ORDER BY id").all(), [
      { id: 1, email: "new@example.com", profile_json: '{"theme":"dark"}' },
      { id: 2, email: "keep@example.com", profile_json: null },
    ]);
  } finally { sqlite.close(); }
});

test("mirrors composite primary keys and deletes only the requested record", () => {
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE role_permissions (role_id INTEGER NOT NULL, permission_id INTEGER NOT NULL, PRIMARY KEY(role_id, permission_id))");
  const mirror = createSqliteRecordMirror({ sqlite });
  try {
    mirror.upsert({ tableName: "role_permissions", record: { role_id: 1, permission_id: 2 } });
    mirror.upsert({ tableName: "role_permissions", record: { role_id: 1, permission_id: 3 } });
    mirror.remove({ tableName: "role_permissions", recordKey: { role_id: 1, permission_id: 2 } });
    assert.deepEqual(sqlite.prepare("SELECT * FROM role_permissions").all(), [{ role_id: 1, permission_id: 3 }]);
  } finally { sqlite.close(); }
});

test("rejects unknown tables and missing primary keys without schema mutation", () => {
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT)");
  const mirror = createSqliteRecordMirror({ sqlite });
  try {
    assert.throws(() => mirror.upsert({ tableName: "missing", record: { id: 1 } }), { code: "SQLITE_MIRROR_TABLE_MISSING" });
    assert.throws(() => mirror.upsert({ tableName: "notes", record: { body: "no key" } }), /Primary key id is required/);
    assert.equal(sqlite.pragma("table_info(notes)").length, 2);
  } finally { sqlite.close(); }
});
