import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { createSqliteWriteJournal } from "./createSqliteWriteJournal.js";

test("persists write intent and deduplicates retries by idempotency key", () => {
  const sqlite = new Database(":memory:");
  const journal = createSqliteWriteJournal({ sqlite, now: () => "2026-12-12T00:00:00.000Z" });
  try {
    const first = journal.recordIntent({
      idempotencyKey: "req-001", primaryDatabase: "supabase",
      tableName: "messages", operation: "INSERT", recordKey: "m-1",
      payload: { id: "m-1", content: "hello" },
    });
    const retry = journal.recordIntent({
      idempotencyKey: "req-001", primaryDatabase: "supabase",
      tableName: "messages", operation: "INSERT", recordKey: "m-1",
      payload: { id: "m-1", content: "hello" },
    });
    assert.equal(first.inserted, true);
    assert.equal(retry.inserted, false);
    assert.equal(journal.getPendingCount(), 1);
    assert.equal(journal.listPending()[0].payload.content, "hello");
  } finally { sqlite.close(); }
});

test("rejects reuse of an idempotency key for a different write", () => {
  const sqlite = new Database(":memory:");
  const journal = createSqliteWriteJournal({ sqlite });
  try {
    journal.recordIntent({ idempotencyKey: "same", primaryDatabase: "neon", tableName: "users", operation: "UPDATE", payload: { id: 1 } });
    assert.throws(
      () => journal.recordIntent({ idempotencyKey: "same", primaryDatabase: "neon", tableName: "users", operation: "UPDATE", payload: { id: 2 } }),
      { code: "SQLITE_JOURNAL_IDEMPOTENCY_CONFLICT" },
    );
  } finally { sqlite.close(); }
});

test("tracks primary acknowledgement and pending failure attempts", () => {
  const sqlite = new Database(":memory:");
  const journal = createSqliteWriteJournal({ sqlite });
  try {
    journal.recordIntent({ idempotencyKey: "a", primaryDatabase: "prisma", tableName: "ai_models", operation: "UPDATE", payload: { id: 5 } });
    const failed = journal.markFailed("a", { errorCode: "ECONNREFUSED" });
    assert.equal(failed.attempts, 1);
    assert.equal(failed.status, "PENDING");
    const applied = journal.markApplied("a");
    assert.equal(applied.status, "APPLIED");
    assert.equal(journal.getPendingCount(), 0);
  } finally { sqlite.close(); }
});
