import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseConnectionManager } from "./connectionManager.js";
import { shouldUseSqliteFallback } from "./failoverPolicy.js";

test("a failed named connection does not prevent another connection from connecting", async () => {
  const manager = new DatabaseConnectionManager();
  manager.registerAdapter("mysql", () => ({
    async connect() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async close() {},
  }));
  manager.registerAdapter("postgres", () => ({
    async connect() {},
    async close() {},
  }));

  manager.addConnection({ id: "primary", name: "Primary MySQL", type: "mysql" });
  manager.addConnection({ id: "analytics", name: "Analytics PostgreSQL", type: "postgres" });

  const failed = await manager.connect("primary");
  const connected = await manager.connect("analytics");

  assert.equal(failed.status, "DISCONNECTED");
  assert.equal(connected.status, "CONNECTED");
  assert.equal(manager.listConnections().length, 2);
});

test("SQLite read fallback requires an available and fresh replica", () => {
  const error = Object.assign(new Error("offline"), { code: "ECONNREFUSED" });
  assert.equal(shouldUseSqliteFallback({
    error, operation: "read", fallbackEnabled: true, sqliteHealthy: true, replicaFresh: true,
  }), true);
  assert.equal(shouldUseSqliteFallback({
    error, operation: "read", fallbackEnabled: true, sqliteHealthy: true, replicaFresh: false,
  }), false);
});

test("SQLite write fallback requires idempotency and a durable outbox", () => {
  const error = Object.assign(new Error("offline"), { code: "ECONNRESET" });
  assert.equal(shouldUseSqliteFallback({
    error, operation: "write", fallbackEnabled: true, sqliteHealthy: true, replicaFresh: true,
  }), false);
  assert.equal(shouldUseSqliteFallback({
    error, operation: "write", fallbackEnabled: true, sqliteHealthy: true, replicaFresh: true,
    idempotencyKey: "request-123", durableOutboxEnabled: true,
  }), true);
});

test("application errors do not trigger database failover", () => {
  assert.equal(shouldUseSqliteFallback({
    error: Object.assign(new Error("constraint violation"), { code: "SQLITE_CONSTRAINT" }),
    operation: "read", fallbackEnabled: true, sqliteHealthy: true, replicaFresh: true,
  }), false);
});
