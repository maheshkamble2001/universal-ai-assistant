import { createSqlitePayloadCipher } from "../../../database/createSqlitePayloadCipher.js";
const STATUSES = Object.freeze(["PENDING", "APPLIED", "CONFLICT", "DEAD"]);

function required(value, label) {
  const result = String(value ?? "").trim();
  if (!result) throw new TypeError(`${label} is required.`);
  return result;
}

function json(value) {
  const encoded = JSON.stringify(value ?? null);
  if (encoded === undefined) throw new TypeError("Journal payload must be JSON serializable.");
  return encoded;
}

/**
 * Durable local journal for database writes. It records intent before remote
 * writes and tracks acknowledgement/replay state. It deliberately does not
 * guess model-specific SQL for replay; callers provide the owning adapter.
 */
export function createSqliteWriteJournal({ sqlite, now = () => new Date().toISOString(), encryptionKey = null, payloadCipher = null } = {}) {
  if (!sqlite || typeof sqlite.prepare !== "function" || typeof sqlite.exec !== "function") {
    throw new TypeError("A better-sqlite3 connection is required.");
  }

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS app_write_journal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      primary_database TEXT NOT NULL,
      table_name TEXT NOT NULL,
      operation TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
      record_key TEXT,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPLIED', 'CONFLICT', 'DEAD')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error_code TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      applied_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_app_write_journal_status_created
      ON app_write_journal(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_app_write_journal_target
      ON app_write_journal(primary_database, table_name, record_key);
  `);

  const cipher = payloadCipher || (encryptionKey ? createSqlitePayloadCipher({ encryptionKey }) : null);
  if (cipher) {
    const legacyRows = sqlite.prepare("SELECT id, payload_json FROM app_write_journal").all();
    const migrate = sqlite.prepare("UPDATE app_write_journal SET payload_json = ? WHERE id = ?");
    sqlite.transaction(() => {
      for (const row of legacyRows) if (!cipher.isEncrypted(row.payload_json)) {
        migrate.run(cipher.encrypt(row.payload_json, "journal.payload_json"), row.id);
      }
    })();
  }

  function decodePayload(value) {
    const raw = cipher ? cipher.decrypt(value, "journal.payload_json") : value;
    return JSON.parse(raw);
  }

  const insert = sqlite.prepare(`
    INSERT INTO app_write_journal
      (idempotency_key, primary_database, table_name, operation, record_key,
       payload_json, status, created_at, updated_at)
    VALUES (@idempotencyKey, @primaryDatabase, @tableName, @operation, @recordKey,
       @payloadJson, 'PENDING', @createdAt, @updatedAt)
    ON CONFLICT(idempotency_key) DO NOTHING
  `);
  const getByKey = sqlite.prepare("SELECT * FROM app_write_journal WHERE idempotency_key = ?");
  const updateState = sqlite.prepare(`
    UPDATE app_write_journal
    SET status = @status, attempts = attempts + @incrementAttempts,
        last_error_code = @errorCode, updated_at = @updatedAt,
        applied_at = CASE WHEN @status = 'APPLIED' THEN @updatedAt ELSE applied_at END
    WHERE idempotency_key = @idempotencyKey
  `);
  const updatePayload = sqlite.prepare("UPDATE app_write_journal SET payload_json = ?, updated_at = ? WHERE idempotency_key = ?");
  const listPending = sqlite.prepare(`
    SELECT * FROM app_write_journal WHERE status = 'PENDING'
    ORDER BY id ASC LIMIT ?
  `);

  return Object.freeze({
    recordIntent(input = {}) {
      const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
      const primaryDatabase = required(input.primaryDatabase, "primaryDatabase").toLowerCase();
      const tableName = required(input.tableName, "tableName");
      const operation = required(input.operation, "operation").toUpperCase();
      if (!["INSERT", "UPDATE", "DELETE"].includes(operation)) {
        throw new TypeError("operation must be INSERT, UPDATE, or DELETE.");
      }
      const createdAt = now();
      const payloadJson = json(input.payload);
      const values = {
        idempotencyKey, primaryDatabase, tableName, operation,
        recordKey: input.recordKey == null ? null : (typeof input.recordKey === "object" ? JSON.stringify(input.recordKey) : String(input.recordKey)),
        payloadJson: cipher ? cipher.encrypt(payloadJson, "journal.payload_json") : payloadJson, createdAt, updatedAt: createdAt,
      };
      const result = insert.run(values);
      const row = getByKey.get(idempotencyKey);
      const existingPayloadJson = cipher ? cipher.decrypt(row.payload_json, "journal.payload_json") : row.payload_json;
      if (row.primary_database !== primaryDatabase || row.table_name !== tableName ||
          row.operation !== operation || existingPayloadJson !== payloadJson) {
        throw Object.assign(new Error("Idempotency key was already used for a different database operation."), {
          code: "SQLITE_JOURNAL_IDEMPOTENCY_CONFLICT",
        });
      }
      return { ...row, inserted: result.changes === 1 };
    },
    updatePayload(idempotencyKey, payload) {
      const key = required(idempotencyKey, "idempotencyKey");
      const payloadJson = json(payload);
      const stored = cipher ? cipher.encrypt(payloadJson, "journal.payload_json") : payloadJson;
      const result = updatePayload.run(stored, now(), key);
      if (!result.changes) throw Object.assign(new Error("Journal entry was not found."), { code: "SQLITE_JOURNAL_ENTRY_NOT_FOUND" });
      return getByKey.get(key);
    },
    markApplied(idempotencyKey) {
      const key = required(idempotencyKey, "idempotencyKey");
      const result = updateState.run({
        idempotencyKey: key, status: "APPLIED", incrementAttempts: 0,
        errorCode: null, updatedAt: now(),
      });
      if (!result.changes) throw Object.assign(new Error("Journal entry was not found."), { code: "SQLITE_JOURNAL_ENTRY_NOT_FOUND" });
      return getByKey.get(key);
    },
    markFailed(idempotencyKey, { errorCode = "PRIMARY_WRITE_FAILED", status = "PENDING" } = {}) {
      if (!STATUSES.includes(status) || status === "APPLIED") throw new TypeError("Invalid journal failure status.");
      const key = required(idempotencyKey, "idempotencyKey");
      const result = updateState.run({
        idempotencyKey: key, status, incrementAttempts: 1,
        errorCode: String(errorCode), updatedAt: now(),
      });
      if (!result.changes) throw Object.assign(new Error("Journal entry was not found."), { code: "SQLITE_JOURNAL_ENTRY_NOT_FOUND" });
      return getByKey.get(key);
    },
    listPending({ limit = 100 } = {}) {
      const safeLimit = Math.max(1, Math.min(1000, Number.isInteger(limit) ? limit : 100));
      return listPending.all(safeLimit).map((row) => ({ ...row, payload: decodePayload(row.payload_json) }));
    },
    get(idempotencyKey) {
      const row = getByKey.get(required(idempotencyKey, "idempotencyKey"));
      return row ? { ...row, payload: decodePayload(row.payload_json) } : null;
    },
    getPendingCount() {
      return sqlite.prepare("SELECT COUNT(*) AS count FROM app_write_journal WHERE status = 'PENDING'").get().count;
    },
  });
}
