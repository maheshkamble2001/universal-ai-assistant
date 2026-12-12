import { createSqlitePayloadCipher } from "../../../database/createSqlitePayloadCipher.js";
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


test("queues encrypted owner-scoped fallback upserts and delete tombstones", () => {
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, content TEXT)");
  const encryptionKey = Buffer.alloc(32, 16);
  const mirror = createSqliteRecordMirror({ sqlite, encryptionKey });
  try {
    mirror.upsertAndQueue({
      sourceDatabase: "supabase", ownerUserId: 41, tableName: "messages",
      record: { id: 7, user_id: 41, content: "offline message" },
    });
    mirror.upsertAndQueue({
      sourceDatabase: "supabase", ownerUserId: 41, tableName: "messages",
      record: { id: 7, user_id: 41, content: "offline message" },
    });
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM app_backup_sync_queue").get().count, 1);
    const queued = sqlite.prepare("SELECT owner_user_id, sync_status, row_json FROM app_backup_sync_queue").get();
    assert.equal(queued.owner_user_id, 41);
    assert.equal(queued.sync_status, "PENDING");
    assert.equal(createSqlitePayloadCipher({ encryptionKey }).isEncrypted(queued.row_json), true);
    mirror.removeAndQueue({
      sourceDatabase: "supabase", ownerUserId: 41, tableName: "messages", recordKey: 7,
    });
    const events = sqlite.prepare("SELECT operation, owner_user_id, sync_status FROM app_backup_sync_queue ORDER BY rowid").all();
    assert.deepEqual(events, [
      { operation: "UPSERT", owner_user_id: 41, sync_status: "PENDING" },
      { operation: "DELETE", owner_user_id: 41, sync_status: "PENDING" },
    ]);
    const deleteEvent = sqlite.prepare("SELECT row_json FROM app_backup_sync_queue WHERE operation = 'DELETE'").get();
    assert.deepEqual(JSON.parse(createSqlitePayloadCipher({ encryptionKey }).decrypt(deleteEvent.row_json)), {
      id: 7, user_id: 41, content: "offline message",
    });
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM messages").get().count, 0);
  } finally { sqlite.close(); }
});


test("queues atomic multi-table deletes with encrypted before-images and owner identity", () => {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE conversations (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT);
    CREATE TABLE messages (id INTEGER PRIMARY KEY, conversation_id INTEGER NOT NULL, role TEXT NOT NULL, content TEXT);
    INSERT INTO conversations VALUES (-1, 77, 'Local chat');
    INSERT INTO messages VALUES (-2, -1, 'user', 'Local message');
  `);
  const encryptionKey = Buffer.alloc(32, 71);
  const mirror = createSqliteRecordMirror({ sqlite, encryptionKey });
  try {
    const conversation = sqlite.prepare("SELECT * FROM conversations WHERE id = -1").get();
    const message = sqlite.prepare("SELECT * FROM messages WHERE id = -2").get();
    sqlite.transaction(() => {
      sqlite.prepare("DELETE FROM messages WHERE conversation_id = -1").run();
      sqlite.prepare("DELETE FROM conversations WHERE id = -1").run();
    })();
    mirror.applyAndQueueBatch([
      { tableName: "messages", operation: "DELETE", recordKey: { id: -2 }, expectedRecord: message, record: message, sourceDatabase: "supabase", ownerUserId: 77 },
      { tableName: "conversations", operation: "DELETE", recordKey: { id: -1 }, expectedRecord: conversation, record: conversation, sourceDatabase: "supabase", ownerUserId: 77 },
    ]);
    const events = sqlite.prepare("SELECT table_name, operation, owner_user_id, sync_status, row_json FROM app_backup_sync_queue ORDER BY rowid").all();
    assert.deepEqual(events.map(({ table_name, operation, owner_user_id, sync_status }) => ({ table_name, operation, owner_user_id, sync_status })), [
      { table_name: "messages", operation: "DELETE", owner_user_id: 77, sync_status: "PENDING" },
      { table_name: "conversations", operation: "DELETE", owner_user_id: 77, sync_status: "PENDING" },
    ]);
    assert.equal(events.every(item => createSqlitePayloadCipher({ encryptionKey }).isEncrypted(item.row_json)), true);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM conversations").get().count, 0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM messages").get().count, 0);
  } finally { sqlite.close(); }
});
