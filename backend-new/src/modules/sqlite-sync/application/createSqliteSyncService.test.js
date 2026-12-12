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
    async findAll({ where, order, limit }) {
      const entries = Object.entries(where);
      const filtered = rows.filter((item) => entries.every(([key, value]) => {
        if (value && typeof value === "object") {
          const operator = Object.getOwnPropertySymbols(value)[0];
          if (!operator) return false;
          const op = String(operator.description);
          if (op === "ne") return item[key] !== value[operator];
          if (op === "gt") return Number(item[key]) > Number(value[operator]);
        }
        return item[key] === value;
      })).sort((a, b) => Number(a.id) - Number(b.id));
      return filtered.slice(0, limit);
    },
    async create(values) {
      if (rows.some((item) => item.device_id === values.device_id && item.event_id === values.event_id)) {
        const error = new Error("unique"); error.name = "SequelizeUniqueConstraintError"; throw error;
      }
      const stored = { id: rows.filter((item) => item.event_id).length + 1, ...values }; rows.push(stored);
      return stored;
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


test("pulls only another device's events for the same user with stable cursor pagination", async () => {
  const m = models();
  const service = createSqliteSyncService({ models: m, allowedTables: { neon: ["users"] }, encryptionKey: Buffer.alloc(32, 4) });
  await service.registerDevice({ userId: 7, deviceId: "device-a" });
  await service.registerDevice({ userId: 7, deviceId: "device-b" });
  await service.registerDevice({ userId: 8, deviceId: "device-c" });
  const makeEvent = (eventId, name) => ({
    eventId, sourceDatabase: "neon", tableName: "users", operation: "UPSERT",
    primaryKey: { id: eventId }, record: { name },
  });
  await service.receiveBatch({ userId: 7, deviceId: "device-a", events: [makeEvent("a-1", "first"), makeEvent("a-2", "second")] });
  await service.receiveBatch({ userId: 8, deviceId: "device-c", events: [makeEvent("c-1", "private")] });
  const first = await service.pullEvents({ userId: 7, deviceId: "device-b", cursor: "0", limit: 1 });
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].eventId, "a-1");
  assert.equal(first.events[0].record.name, "first");
  assert.equal(first.hasMore, true);
  const second = await service.pullEvents({ userId: 7, deviceId: "device-b", cursor: first.nextCursor, limit: 1 });
  assert.equal(second.events.length, 1);
  assert.equal(second.events[0].eventId, "a-2");
  assert.equal(second.hasMore, false);
  assert.equal(second.events.some((event) => event.eventId === "c-1"), false);
});

test("rejects pull requests from unregistered devices and invalid pagination", async () => {
  const m = models();
  const service = createSqliteSyncService({ models: m, allowedTables: { neon: ["users"] }, encryptionKey: Buffer.alloc(32, 5) });
  await assert.rejects(
    () => service.pullEvents({ userId: 7, deviceId: "unknown-device" }),
    (error) => error.code === "SQLITE_SYNC_DEVICE_NOT_REGISTERED",
  );
  await service.registerDevice({ userId: 7, deviceId: "device-a" });
  await assert.rejects(
    () => service.pullEvents({ userId: 7, deviceId: "device-a", cursor: "-1" }),
    (error) => error.code === "SQLITE_SYNC_CURSOR_INVALID",
  );
  await assert.rejects(
    () => service.pullEvents({ userId: 7, deviceId: "device-a", limit: 101 }),
    (error) => error.code === "SQLITE_SYNC_LIMIT_INVALID",
  );
});
