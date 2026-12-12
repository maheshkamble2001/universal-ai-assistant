import test from "node:test";
import assert from "node:assert/strict";
import { createSqliteSyncService } from "./createSqliteSyncService.js";

function createModel() {
  const rows = [];
  return {
    rows,
    async findOrCreate({ where, defaults }) {
      let row = rows.find((item) => item.device_id === where.device_id);
      if (!row) { row = { ...defaults, async update(values) { Object.assign(this, values); } }; rows.push(row); }
      return [row, true];
    },
    async findOne({ where }) { return rows.find((item) => Object.entries(where).every(([key, value]) => item[key] === value)) || null; },
    async create(values) {
      if (rows.some((item) => item.device_id === values.device_id && item.event_id === values.event_id)) {
        const error = new Error("unique"); error.name = "SequelizeUniqueConstraintError"; throw error;
      }
      rows.push({ ...values });
      return values;
    },
  };
}

function models() {
  const devices = createModel();
  const events = createModel();
  return { SyncDevice: devices, SyncEvent: events, devices, events };
}

test("registers a device to the authenticated user and rejects cross-user reuse", async () => {
  const m = models();
  const service = createSqliteSyncService({ models: m, allowedTables: { neon: ["users"] }, encryptionKey: Buffer.alloc(32, 7), now: () => new Date("2026-12-12T00:00:00.000Z") });
  await service.registerDevice({ userId: 7, deviceId: "device-a", deviceName: "Laptop" });
  await assert.rejects(
    () => service.registerDevice({ userId: 8, deviceId: "device-a" }),
    (error) => error.code === "SQLITE_SYNC_DEVICE_OWNERSHIP_CONFLICT",
  );
});

test("stores unique event payloads encrypted and acknowledges idempotent retries", async () => {
  const m = models();
  const service = createSqliteSyncService({ models: m, allowedTables: { neon: ["users"] }, encryptionKey: "a-secure-test-encryption-key" });
  await service.registerDevice({ userId: 7, deviceId: "device-a" });
  const event = {
    eventId: "event-1", sourceDatabase: "neon", tableName: "users", operation: "UPSERT",
    primaryKey: { id: 12 }, record: { email: "private@example.com" }, createdAt: "2026-12-12T00:00:00.000Z",
  };
  const first = await service.receiveBatch({ userId: 7, deviceId: "device-a", events: [event] });
  const second = await service.receiveBatch({ userId: 7, deviceId: "device-a", events: [event] });
  assert.deepEqual(first.acceptedEventIds, ["event-1"]);
  assert.deepEqual(second.acceptedEventIds, ["event-1"]);
  assert.equal(m.events.rows.length, 1);
  const stored = m.events.rows[0];
  assert.equal(stored.payload_ciphertext.includes("private@example.com"), false);
  assert.equal(stored.primary_key_json, '{"protected":true}');
  assert.ok(stored.payload_iv);
  assert.ok(stored.payload_auth_tag);
});

test("rejects unregistered devices and flags event id reuse with changed payload", async () => {
  const m = models();
  const service = createSqliteSyncService({ models: m, allowedTables: { neon: ["users"] }, encryptionKey: "a-secure-test-encryption-key" });
  const event = { eventId: "event-1", sourceDatabase: "neon", tableName: "users", operation: "INSERT", primaryKey: { id: 1 }, record: { name: "A" } };
  await assert.rejects(
    () => service.receiveBatch({ userId: 7, deviceId: "device-a", events: [event] }),
    (error) => error.code === "SQLITE_SYNC_DEVICE_NOT_REGISTERED",
  );
  await service.registerDevice({ userId: 7, deviceId: "device-a" });
  const result = await service.receiveBatch({ userId: 7, deviceId: "device-a", events: [event, { ...event, record: { name: "B" } }] });
  assert.deepEqual(result.acceptedEventIds, ["event-1"]);
  assert.deepEqual(result.conflicts, [{ eventId: "event-1", reason: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH" }]);
});


test("rejects unregistered source databases and tables without storing their payloads", async () => {
  const m = models();
  const service = createSqliteSyncService({
    models: m,
    allowedTables: { neon: ["users"] },
    encryptionKey: Buffer.alloc(32, 9),
  });
  await service.registerDevice({ userId: 7, deviceId: "device-a" });
  const result = await service.receiveBatch({
    userId: 7,
    deviceId: "device-a",
    events: [
      { eventId: "bad-table", sourceDatabase: "neon", tableName: "admin_secrets", operation: "UPSERT", primaryKey: { id: 1 }, record: { secret: "x" } },
      { eventId: "bad-source", sourceDatabase: "unknown-db", tableName: "users", operation: "UPSERT", primaryKey: { id: 2 }, record: { name: "x" } },
    ],
  });
  assert.deepEqual(result.acceptedEventIds, []);
  assert.deepEqual(result.conflicts, [
    { eventId: "bad-table", reason: "SQLITE_SYNC_VALIDATION_FAILED" },
    { eventId: "bad-source", reason: "SQLITE_SYNC_VALIDATION_FAILED" },
  ]);
  assert.equal(m.events.rows.length, 0);
});
