import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeUserSettingsSchema } from "./userSettingsSchema.js";

test("personal settings schema is idempotent and isolates settings by user", () => {
  const db = new Database(":memory:");
  try {
    db.pragma("foreign_keys = ON");
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        full_name TEXT NOT NULL
      );
      INSERT INTO users (id, full_name) VALUES (1, 'User One'), (2, 'User Two');
    `);
    initializeUserSettingsSchema(db);
    initializeUserSettingsSchema(db);

    db.prepare("INSERT INTO user_settings (user_id, settings_json) VALUES (?, ?)").run(1, JSON.stringify({ responseStyle: "concise" }));
    db.prepare("INSERT INTO user_settings (user_id, settings_json) VALUES (?, ?)").run(2, JSON.stringify({ responseStyle: "detailed" }));

    assert.equal(JSON.parse(db.prepare("SELECT settings_json FROM user_settings WHERE user_id = 1").get().settings_json).responseStyle, "concise");
    assert.equal(JSON.parse(db.prepare("SELECT settings_json FROM user_settings WHERE user_id = 2").get().settings_json).responseStyle, "detailed");
    assert.throws(() => db.prepare("INSERT INTO user_settings (user_id) VALUES (999)").run());
    const insertHistory = db.prepare("INSERT INTO user_settings_history (user_id, version, changed_keys_json, previous_settings_json, current_settings_json) VALUES (?, ?, ?, ?, ?)");
    insertHistory.run(1, 1, "[]", "{}", "{}");
    assert.throws(() => insertHistory.run(1, 1, "[]", "{}", "{}"));
    assert.throws(() => insertHistory.run(999, 1, "[]", "{}", "{}"));
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM user_settings_history").get().count, 1);
  } finally {
    db.close();
  }
});

test("personal settings history is versioned per account", () => {
  const db = new Database(":memory:");
  try {
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users (id) VALUES (7);");
    initializeUserSettingsSchema(db);
    db.prepare(`
      INSERT INTO user_settings_history (
        user_id, version, changed_keys_json, previous_settings_json, current_settings_json
      ) VALUES (?, ?, ?, ?, ?)
    `).run(7, 1, JSON.stringify(["voiceStyle"]), "{}", JSON.stringify({ voiceStyle: "natural" }));
    assert.equal(db.prepare("SELECT version FROM user_settings_history WHERE user_id = 7").get().version, 1);
    assert.throws(() => db.prepare(`
      INSERT INTO user_settings_history (
        user_id, version, changed_keys_json, previous_settings_json, current_settings_json
      ) VALUES (?, ?, ?, ?, ?)
    `).run(7, 1, "[]", "{}", "{}"));
  } finally {
    db.close();
  }
});
