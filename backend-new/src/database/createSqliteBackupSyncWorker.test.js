import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";
import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { createSqliteBackupSyncWorker } from "./createSqliteBackupSyncWorker.js";

function setup() {
  const sqliteConnection = new Database(":memory:");
  sqliteConnection.exec(`
    CREATE TABLE app_backup_sync_queue (
      event_id TEXT PRIMARY KEY, device_id TEXT NOT NULL, owner_user_id INTEGER, source_database TEXT NOT NULL,
      table_name TEXT NOT NULL, operation TEXT NOT NULL, primary_key_json TEXT NOT NULL,
      row_json TEXT, sync_status TEXT NOT NULL DEFAULT 'PENDING', attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT, created_at TEXT NOT NULL, delivered_at TEXT
    );
  `);
  const insert = sqliteConnection.prepare(`
    INSERT INTO app_backup_sync_queue
      (event_id, device_id, owner_user_id, source_database, table_name, operation, primary_key_json, row_json, created_at)
    VALUES (?, ?, ?, 'neon', 'users', 'UPSERT', '{"id":1}', '{"id":1,"name":"A"}', '2026-12-12T00:00:00.000Z')
  `);
  return { sqliteConnection, insert };
}

test("does not claim synchronization when no remote transport is configured", async () => {
  const { sqliteConnection } = setup();
  try {
    const worker = createSqliteBackupSyncWorker({ sqliteConnection });
    assert.equal((await worker.runOnce()).reason, "SYNC_TRANSPORT_NOT_CONFIGURED");
  } finally { sqliteConnection.close(); }
});

test("delivers acknowledged events and preserves remote conflicts", async () => {
  const { sqliteConnection, insert } = setup();
  try {
    insert.run("event-1", "device-1", 1);
    insert.run("event-2", "device-1", 1);
    let sent;
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection,
      transport: { async sendBatch(payload) {
        sent = payload;
        return { acceptedEventIds: ["event-1"], conflicts: [{ eventId: "event-2", reason: "REMOTE_VERSION_CHANGED" }] };
      } },
      now: () => new Date("2026-12-12T00:01:00.000Z"),
    });
    const result = await worker.runOnce();
    assert.equal(sent.events.length, 2);
    assert.equal(sent.events[0].primaryKey.id, 1);
    assert.deepEqual(result, { status: "completed", selected: 2, delivered: 1, conflicts: 1, retried: 0, dead: 0 });
    const states = sqliteConnection.prepare("SELECT event_id, sync_status FROM app_backup_sync_queue ORDER BY event_id").all();
    assert.deepEqual(states, [{ event_id: "event-1", sync_status: "DELIVERED" }, { event_id: "event-2", sync_status: "CONFLICT" }]);
  } finally { sqliteConnection.close(); }
});


test("never mixes different user owners or device identities in one batch", async () => {
  const { sqliteConnection, insert } = setup();
  try {
    insert.run("user-one-event", "device-user-one", 1);
    insert.run("user-two-event", "device-user-two", 2);
    let sent;
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection,
      transport: { async sendBatch(payload) {
        sent = payload;
        return { acceptedEventIds: ["user-one-event"], conflicts: [] };
      } },
      now: () => new Date("2026-12-12T00:01:00.000Z"),
    });
    const result = await worker.runOnce();
    assert.equal(sent.userId, 1);
    assert.equal(sent.deviceId, "device-user-one");
    assert.deepEqual(sent.events.map((event) => event.eventId), ["user-one-event"]);
    assert.equal(result.delivered, 1);
    assert.equal(sqliteConnection.prepare("SELECT sync_status FROM app_backup_sync_queue WHERE event_id = ?").get("user-two-event").sync_status, "PENDING");
  } finally { sqliteConnection.close(); }
});


test("keeps owner events pending until that owner has an active session token", async () => {
  const { sqliteConnection, insert } = setup();
  try {
    insert.run("event-no-session", "device-1", 42);
    let calls = 0;
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection,
      transport: { async sendBatch() { calls += 1; return { acceptedEventIds: ["event-no-session"], conflicts: [] }; } },
      isUserAuthenticated: ({ userId }) => userId === 7,
      now: () => new Date("2026-12-12T00:01:00.000Z"),
    });
    const result = await worker.runOnce();
    assert.equal(calls, 0);
    assert.equal(result.status, "idle");
    assert.equal(sqliteConnection.prepare("SELECT sync_status FROM app_backup_sync_queue WHERE event_id = ?").get("event-no-session").sync_status, "PENDING");
  } finally { sqliteConnection.close(); }
});

test("retries failed acknowledgements and moves exhausted events to dead letter", async () => {
  const { sqliteConnection, insert } = setup();
  try {
    insert.run("event-1", "device-1", 1);
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection,
      transport: { async sendBatch() { throw new Error("network offline"); } },
      maxAttempts: 1,
      now: () => new Date("2026-12-12T00:01:00.000Z"),
    });
    const result = await worker.runOnce();
    assert.equal(result.dead, 1);
    const row = sqliteConnection.prepare("SELECT sync_status, attempts, last_error, next_retry_at FROM app_backup_sync_queue").get();
    assert.equal(row.sync_status, "DEAD");
    assert.equal(row.attempts, 1);
    assert.equal(row.last_error, "network offline");
    assert.equal(row.next_retry_at, null);
  } finally { sqliteConnection.close(); }
});

test("decrypts encrypted local queue payloads only when constructing the outbound event", async () => {
  const { sqliteConnection, insert } = setup();
  try {
    insert.run("event-1", "device-1", 1);
    const key = Buffer.alloc(32, 9);
    const cipher = createSqlitePayloadCipher({ encryptionKey: key });
    const encrypted = cipher.encrypt(JSON.stringify({ id: 1, name: "Sensitive" }), "queue.row_json");
    sqliteConnection.prepare("UPDATE app_backup_sync_queue SET row_json = ?").run(encrypted);
    let sent;
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection, encryptionKey: key,
      transport: { async sendBatch(payload) { sent = payload; return { acceptedEventIds: ["event-1"], conflicts: [] }; } },
    });
    const result = await worker.runOnce();
    assert.equal(result.delivered, 1);
    assert.deepEqual(sent.events[0].record, { id: 1, name: "Sensitive" });
    assert.equal(sqliteConnection.prepare("SELECT row_json FROM app_backup_sync_queue").get().row_json, encrypted);
  } finally { sqliteConnection.close(); }
});


test("uploads owner and conversation parent rows before dependent message rows", async () => {
  const { sqliteConnection } = setup();
  try {
    const add = sqliteConnection.prepare(`
      INSERT INTO app_backup_sync_queue
        (event_id, device_id, owner_user_id, source_database, table_name, operation, primary_key_json, row_json, created_at)
      VALUES (?, 'device-1', 9, 'neon', ?, 'UPSERT', ?, ?, ?)
    `);
    add.run("message", "messages", '{"id":3}', '{"id":3,"conversation_id":2}', "2026-12-12T00:00:00.000Z");
    add.run("conversation", "conversations", '{"id":2}', '{"id":2,"user_id":9}', "2026-12-12T00:00:00.000Z");
    add.run("user", "users", '{"id":9}', '{"id":9,"name":"Owner"}', "2026-12-12T00:00:00.000Z");
    let sent;
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection,
      transport: { async sendBatch(payload) {
        sent = payload;
        return { acceptedEventIds: payload.events.map((event) => event.eventId), conflicts: [] };
      } },
    });
    await worker.runOnce();
    assert.deepEqual(sent.events.map((event) => event.eventId), ["user", "conversation", "message"]);
  } finally { sqliteConnection.close(); }
});


test("uploads dependent delete tombstones before parent deletes", async () => {
  const { sqliteConnection } = setup();
  try {
    const add = sqliteConnection.prepare(`
      INSERT INTO app_backup_sync_queue
        (event_id, device_id, owner_user_id, source_database, table_name, operation, primary_key_json, row_json, created_at)
      VALUES (?, 'device-1', 9, 'neon', ?, 'DELETE', ?, ?, ?)
    `);
    add.run("delete-user", "users", '{"id":9}', '{"id":9,"name":"Owner"}', "2026-12-12T00:00:00.000Z");
    add.run("delete-conversation", "conversations", '{"id":2}', '{"id":2,"user_id":9}', "2026-12-12T00:00:00.000Z");
    add.run("delete-message", "messages", '{"id":3}', '{"id":3,"conversation_id":2}', "2026-12-12T00:00:00.000Z");
    let sent;
    const worker = createSqliteBackupSyncWorker({
      sqliteConnection,
      transport: { async sendBatch(payload) {
        sent = payload;
        return { acceptedEventIds: payload.events.map((event) => event.eventId), conflicts: [] };
      } },
    });
    await worker.runOnce();
    assert.deepEqual(sent.events.map((event) => event.eventId), ["delete-message", "delete-conversation", "delete-user"]);
  } finally { sqliteConnection.close(); }
});
