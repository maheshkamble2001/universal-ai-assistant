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
export function createSqliteWriteJournal({ sqlite, now = () => new Date().toISOString() } = {}) {
  if (!sqlite || typeof sqlite.prepare !== "function" || typeof sqlite.exec !== "function") {
    throw new TypeError("A better-sqlite3 connection is required.");
  }

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS sqlite_write_journal (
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
    CREATE INDEX IF NOT EXISTS idx_sqlite_write_journal_status_created
      ON sqlite_write_journal(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_sqlite_write_journal_target
      ON sqlite_write_journal(primary_database, table_name, record_key);
  `);

  const insert = sqlite.prepare(`
    INSERT INTO sqlite_write_journal
      (idempotency_key, primary_database, table_name, operation, record_key,
       payload_json, status, created_at, updated_at)
    VALUES (@idempotencyKey, @primaryDatabase, @tableName, @operation, @recordKey,
       @payloadJson, 'PENDING', @createdAt, @updatedAt)
    ON CONFLICT(idempotency_key) DO NOTHING
  `);
  const getByKey = sqlite.prepare("SELECT * FROM sqlite_write_journal WHERE idempotency_key = ?");
  const updateState = sqlite.prepare(`
    UPDATE sqlite_write_journal
    SET status = @status, attempts = attempts + @incrementAttempts,
        last_error_code = @errorCode, updated_at = @updatedAt,
        applied_at = CASE WHEN @status = 'APPLIED' THEN @updatedAt ELSE applied_at END
    WHERE idempotency_key = @idempotencyKey
  `);
  const listPending = sqlite.prepare(`
    SELECT * FROM sqlite_write_journal WHERE status = 'PENDING'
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
      const values = {
        idempotencyKey, primaryDatabase, tableName, operation,
        recordKey: input.recordKey == null ? null : String(input.recordKey),
        payloadJson: json(input.payload), createdAt, updatedAt: createdAt,
      };
      const result = insert.run(values);
      const row = getByKey.get(idempotencyKey);
      if (row.primary_database !== primaryDatabase || row.table_name !== tableName ||
          row.operation !== operation || row.payload_json !== values.payloadJson) {
        throw Object.assign(new Error("Idempotency key was already used for a different database operation."), {
          code: "SQLITE_JOURNAL_IDEMPOTENCY_CONFLICT",
        });
      }
      return { ...row, inserted: result.changes === 1 };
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
      return listPending.all(safeLimit).map((row) => ({ ...row, payload: JSON.parse(row.payload_json) }));
    },
    get(idempotencyKey) {
      const row = getByKey.get(required(idempotencyKey, "idempotencyKey"));
      return row ? { ...row, payload: JSON.parse(row.payload_json) } : null;
    },
    getPendingCount() {
      return sqlite.prepare("SELECT COUNT(*) AS count FROM sqlite_write_journal WHERE status = 'PENDING'").get().count;
    },
  });
}
