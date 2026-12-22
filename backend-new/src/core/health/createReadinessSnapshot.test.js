import test from "node:test";
import assert from "node:assert/strict";
import { createReadinessSnapshot } from "./createReadinessSnapshot.js";

test("readiness is ready when the required application database is connected", () => {
  const result = createReadinessSnapshot([
    { id: "supabase", role: "application", enabled: true, status: "CONNECTED" },
  ]);
  assert.equal(result.status, "ready");
  assert.equal(result.ready, true);
  assert.equal(result.dependencies.database.status, "connected");
});

test("readiness is degraded when the application database is disconnected", () => {
  const result = createReadinessSnapshot([
    { id: "supabase", role: "application", enabled: true, status: "DISCONNECTED", lastErrorCode: "ECONNREFUSED" },
  ]);
  assert.equal(result.status, "degraded");
  assert.equal(result.ready, false);
  assert.equal(result.dependencies.database.status, "disconnected");
  assert.deepEqual(result.dependencies.database.unavailable, ["supabase"]);
  assert.equal(result.dependencies.database.connections[0].errorCode, "ECONNREFUSED");
});

test("readiness is degraded when no application database is configured", () => {
  const result = createReadinessSnapshot([]);
  assert.equal(result.status, "degraded");
  assert.equal(result.ready, false);
  assert.equal(result.dependencies.database.status, "not_configured");
});
