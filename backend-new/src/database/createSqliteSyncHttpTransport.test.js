import test from "node:test";
import assert from "node:assert/strict";
import { createSqliteSyncHttpTransport } from "./createSqliteSyncHttpTransport.js";

test("registers a device then sends normalized queue events with bearer authentication", async () => {
  const requests = [];
  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl: "https://api.example.test/api",
    getAccessToken: async () => "access-token",
    deviceName: "Development laptop",
    fetchImpl: async (url, options) => {
      requests.push({ url, options, body: JSON.parse(options.body) });
      return {
        ok: true,
        status: 200,
        async json() {
          return { success: true, data: url.endsWith("/events/batch")
            ? { acceptedEventIds: ["event-1"], conflicts: [] }
            : { deviceId: "device-1", status: "ACTIVE" } };
        },
      };
    },
  });

  const result = await transport.sendBatch({
    deviceId: "device-1",
    events: [{
      eventId: "event-1", sourceDatabase: "neon", tableName: "users",
      operation: "UPSERT", primaryKey: { id: 1 }, record: { id: 1 }, createdAt: "2026-12-12T00:00:00.000Z",
    }],
  });

  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "https://api.example.test/api/sqlite-sync/devices/register");
  assert.equal(requests[0].body.deviceName, "Development laptop");
  assert.equal(requests[1].url, "https://api.example.test/api/sqlite-sync/events/batch");
  assert.equal(requests[1].options.headers.authorization, "Bearer access-token");
  assert.equal(requests[1].body.events[0].operation, "UPSERT");
  assert.deepEqual(result, { acceptedEventIds: ["event-1"], conflicts: [] });
});

test("does not re-register the same device for every batch", async () => {
  let registrations = 0;
  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl: "https://api.example.test/api",
    getAccessToken: async () => "token",
    fetchImpl: async (url) => {
      if (url.endsWith("/devices/register")) registrations += 1;
      return { ok: true, status: 200, async json() {
        return { success: true, data: { acceptedEventIds: ["e"], conflicts: [] } };
      } };
    },
  });
  const payload = { deviceId: "device-1", events: [{ eventId: "e" }] };
  await transport.sendBatch(payload);
  await transport.sendBatch(payload);
  assert.equal(registrations, 1);
});

test("rejects non-HTTPS remote endpoints", () => {
  assert.throws(() => createSqliteSyncHttpTransport({
    apiBaseUrl: "http://api.example.test/api",
    getAccessToken: async () => "token",
    fetchImpl: async () => ({}),
  }), /requires HTTPS/);
});
