import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

import { initializeApprovalSchema } from "./approvalSchema.js";

function createDatabase() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  return db;
}

test("creates approval tables and indexes without changing existing user data", () => {
  const db = createDatabase();

  try {
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        full_name TEXT NOT NULL
      );
      INSERT INTO users (id, full_name) VALUES (7, 'Existing User');
    `);

    initializeApprovalSchema(db);

    const user = db.prepare("SELECT id, full_name FROM users WHERE id = 7").get();
    const requestTable = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'approval_requests'"
    ).get();
    const eventsTable = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'approval_events'"
    ).get();
    const migration = db.prepare(
      "SELECT name FROM app_schema_migrations WHERE name = ?"
    ).get("202611170001-create-approval-tables");

    assert.deepEqual(user, { id: 7, full_name: "Existing User" });
    assert.ok(requestTable);
    assert.ok(eventsTable);
    assert.ok(migration);
  } finally {
    db.close();
  }
});

test("approval schema initialization is safe to run more than once", () => {
  const db = createDatabase();

  try {
    initializeApprovalSchema(db);
    initializeApprovalSchema(db);

    const migrations = db.prepare(
      "SELECT COUNT(*) AS total FROM app_schema_migrations"
    ).get();

    assert.equal(migrations.total, 1);
  } finally {
    db.close();
  }
});

test("approval events are linked to requests and cascade on request deletion", () => {
  const db = createDatabase();

  try {
    initializeApprovalSchema(db);

    db.prepare(`
      INSERT INTO approval_requests (
        id, request_type, requested_by_type, requested_by_id,
        target_json, action_json, plan_json, plan_version, plan_hash,
        risk_level, required_permissions_json, status, created_at, expires_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      "request-1", "CONFIG_CHANGE", "USER", "7",
      "{}", "{}", "{}", 1, "a".repeat(64),
      "LOW", "[]", "PENDING_APPROVAL",
      "2026-11-17T10:00:00.000Z", "2026-11-17T11:00:00.000Z",
    );

    db.prepare(`
      INSERT INTO approval_events (
        approval_request_id, event_type, actor_type, actor_id, details_json, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      "request-1", "REQUEST_CREATED", "USER", "7", "{}", "2026-11-17T10:00:00.000Z",
    );

    assert.equal(
      db.prepare("SELECT COUNT(*) AS total FROM approval_events WHERE approval_request_id = ?")
        .get("request-1").total,
      1,
    );

    db.prepare("DELETE FROM approval_requests WHERE id = ?").run("request-1");

    assert.equal(db.prepare("SELECT COUNT(*) AS total FROM approval_events").get().total, 0);
  } finally {
    db.close();
  }
});
