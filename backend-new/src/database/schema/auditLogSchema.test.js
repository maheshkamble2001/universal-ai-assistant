import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeAuditLogSchema } from "./auditLogSchema.js";

test("audit log schema stores events and supports entity history lookup", () => {
  const db = new Database(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON; CREATE TABLE users (id INTEGER PRIMARY KEY);");
    initializeAuditLogSchema(db);
    initializeAuditLogSchema(db);
    db.prepare("INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata_json) VALUES (?, ?, ?, ?, ?)").run(null, "FEATURE_CREATED", "FEATURE", "1", JSON.stringify({ featureKey: "chat.core" }));
    const rows = db.prepare("SELECT action, entity_type, entity_id FROM audit_logs WHERE entity_type = ? AND entity_id = ?").all("FEATURE", "1");
    assert.deepEqual(rows, [{ action: "FEATURE_CREATED", entity_type: "FEATURE", entity_id: "1" }]);
    assert.throws(() => db.prepare("INSERT INTO audit_logs (action, entity_type, outcome) VALUES ('x', 'x', 'INVALID')").run());
  } finally {
    db.close();
  }
});
