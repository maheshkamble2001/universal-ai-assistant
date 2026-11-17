import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";

import { initializeAiProviderSchema } from "./aiProviderSchema.js";

test("AI provider schema is created idempotently with providers disabled by default", () => {
  const db = new Database(":memory:");

  try {
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY)");

    initializeAiProviderSchema(db);

    const columns = db.pragma("table_info(ai_providers)");
    assert.ok(columns.some((column) => column.name === "encrypted_api_key"));
    assert.equal(
      columns.find((column) => column.name === "is_enabled").dflt_value,
      "0",
    );

    db.prepare(
      "INSERT INTO ai_providers (name, slug, created_by) VALUES (?, ?, ?)",
    ).run("Test Provider", "test-provider", null);

    initializeAiProviderSchema(db);

    const provider = db.prepare(
      "SELECT name, is_enabled FROM ai_providers WHERE slug = ?",
    ).get("test-provider");

    assert.deepEqual(provider, {
      name: "Test Provider",
      is_enabled: 0,
    });
    assert.equal(
      db.prepare("SELECT COUNT(*) AS total FROM ai_providers").get().total,
      1,
    );
  } finally {
    db.close();
  }
});
