import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeAdminSettingsSchema } from "./adminSettingsSchema.js";

test("admin security settings seed safe defaults idempotently", () => {
  const db = new Database(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON; CREATE TABLE users (id INTEGER PRIMARY KEY);");
    initializeAdminSettingsSchema(db);
    initializeAdminSettingsSchema(db);
    const rows = db.prepare("SELECT setting_key, setting_value, value_type, category FROM admin_settings ORDER BY setting_key").all();
    assert.deepEqual(rows, [
      { setting_key: "security.login_attempt_limit", setting_value: "5", value_type: "INTEGER", category: "SECURITY" },
      { setting_key: "security.registration_attempt_limit", setting_value: "5", value_type: "INTEGER", category: "SECURITY" },
      { setting_key: "notifications.retention_days", setting_value: "90", value_type: "INTEGER", category: "NOTIFICATIONS" },
    ]);
    assert.throws(() => db.prepare("INSERT INTO admin_settings (setting_key, setting_value, value_type) VALUES ('x', 'y', 'INVALID')").run());
  } finally {
    db.close();
  }
});
