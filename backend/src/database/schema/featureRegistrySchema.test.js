import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { initializeFeatureRegistrySchema } from "./featureRegistrySchema.js";

test("feature registry initializes idempotently and enforces lifecycle values", () => {
  const db = new Database(":memory:");
  try {
    db.exec("PRAGMA foreign_keys = ON; CREATE TABLE users (id INTEGER PRIMARY KEY);");
    initializeFeatureRegistrySchema(db);
    initializeFeatureRegistrySchema(db);
    const inserted = db.prepare(
      "INSERT INTO feature_registry (feature_key, name, created_by) VALUES (?, ?, ?)"
    ).run("chat.core", "Core Chat", null);
    assert.equal(Number(inserted.lastInsertRowid), 1);
    assert.throws(() => db.prepare(
      "UPDATE feature_registry SET lifecycle_status = ? WHERE id = ?"
    ).run("ENABLED", 1));
    assert.equal(db.prepare("SELECT COUNT(*) AS total FROM feature_registry").get().total, 1);
  } finally {
    db.close();
  }
});
