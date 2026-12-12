import { createSqlitePayloadCipher } from "../../../database/createSqlitePayloadCipher.js";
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


test("encrypts journal payloads at rest and decrypts them for replay", () => {
  const sqlite = new Database(":memory:");
  const encryptionKey = Buffer.alloc(32, 12);
  const journal = createSqliteWriteJournal({ sqlite, encryptionKey });
  try {
    journal.recordIntent({
      idempotencyKey: "secure-journal-1", primaryDatabase: "supabase",
      tableName: "messages", operation: "INSERT", recordKey: "m-secure",
      payload: { id: "m-secure", content: "private journal content" },
    });
    const stored = sqlite.prepare("SELECT payload_json FROM app_write_journal").get().payload_json;
    assert.equal(createSqlitePayloadCipher({ encryptionKey }).isEncrypted(stored), true);
    assert.equal(stored.includes("private journal content"), false);
    assert.deepEqual(journal.get("secure-journal-1").payload, {
      id: "m-secure", content: "private journal content",
    });
    assert.equal(journal.recordIntent({
      idempotencyKey: "secure-journal-1", primaryDatabase: "supabase",
      tableName: "messages", operation: "INSERT", recordKey: "m-secure",
      payload: { id: "m-secure", content: "private journal content" },
    }).inserted, false);
  } finally { sqlite.close(); }
});

test("migrates existing plaintext journal payloads without losing replay data", () => {
  const sqlite = new Database(":memory:");
  try {
    const legacy = createSqliteWriteJournal({ sqlite });
    legacy.recordIntent({
      idempotencyKey: "legacy-journal-1", primaryDatabase: "neon",
      tableName: "users", operation: "UPDATE", recordKey: "5", payload: { id: 5, name: "Legacy" },
    });
    const encrypted = createSqliteWriteJournal({ sqlite, encryptionKey: Buffer.alloc(32, 13) });
    const stored = sqlite.prepare("SELECT payload_json FROM app_write_journal").get().payload_json;
    assert.equal(createSqlitePayloadCipher({ encryptionKey: Buffer.alloc(32, 13) }).isEncrypted(stored), true);
    assert.deepEqual(encrypted.get("legacy-journal-1").payload, { id: 5, name: "Legacy" });
  } finally { sqlite.close(); }
});


test("updates an encrypted pending journal payload after the primary returns generated identifiers", () => {
  const sqlite = new Database(":memory:");
  const encryptionKey = Buffer.alloc(32, 42);
  const journal = createSqliteWriteJournal({ sqlite, encryptionKey });
  try {
    journal.recordIntent({
      idempotencyKey: "generated-record",
      primaryDatabase: "neon",
      tableName: "workspaces",
      operation: "INSERT",
      recordKey: "pending",
      payload: { __sqliteBatch: true, records: [{ tableName: "workspaces", record: { id: -1 } }] },
    });
    journal.updatePayload("generated-record", {
      __sqliteBatch: true,
      records: [{ tableName: "workspaces", record: { id: 901, slug: "created-online" } }],
    });
    const stored = sqlite.prepare("SELECT payload_json FROM app_write_journal WHERE idempotency_key = ?").get("generated-record");
    assert.equal(createSqlitePayloadCipher({ encryptionKey }).isEncrypted(stored.payload_json), true);
    assert.deepEqual(journal.get("generated-record").payload.records[0].record, { id: 901, slug: "created-online" });
  } finally { sqlite.close(); }
});
