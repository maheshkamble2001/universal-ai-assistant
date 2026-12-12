import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";
import { setTimeout as delay } from "node:timers/promises";

function parseJson(value, field) {
  try { return JSON.parse(value); }
  catch { throw Object.assign(new Error(`Invalid ${field} JSON in SQLite backup queue.`), { code: "SQLITE_BACKUP_QUEUE_CORRUPT" }); }
}

export function createSqliteBackupSyncWorker({
  sqliteConnection,
  transport = null,
  batchSize = 100,
  maxAttempts = 8,
  baseRetryMs = 5_000,
  maxRetryMs = 60 * 60 * 1000,
  now = () => new Date(),
  isUserAuthenticated = () => true,
  logger = console,
  encryptionKey = null,
  payloadCipher = null,
} = {}) {
  if (!sqliteConnection?.prepare || !sqliteConnection?.pragma) {
    throw new TypeError("A writable SQLite connection is required.");
  }
  if (!Number.isInteger(batchSize) || batchSize < 1) throw new TypeError("batchSize must be a positive integer.");
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new TypeError("maxAttempts must be a positive integer.");

  const columns = sqliteConnection.pragma("table_info(app_backup_sync_queue)");
  if (!columns.length) throw Object.assign(new Error("SQLite backup sync queue is not initialized."), { code: "SQLITE_BACKUP_QUEUE_NOT_INITIALIZED" });
  if (!columns.some((column) => column.name === "owner_user_id")) {
    sqliteConnection.exec("ALTER TABLE app_backup_sync_queue ADD COLUMN owner_user_id INTEGER");
  }
  if (!columns.some((column) => column.name === "next_retry_at")) {
    sqliteConnection.exec("ALTER TABLE app_backup_sync_queue ADD COLUMN next_retry_at TEXT");
  }

  const cipher = payloadCipher || (encryptionKey ? createSqlitePayloadCipher({ encryptionKey }) : null);
  const selectPending = sqliteConnection.prepare(`
    SELECT event_id, device_id, owner_user_id, source_database, table_name, operation,
           primary_key_json, row_json, attempts, created_at
    FROM app_backup_sync_queue
    WHERE sync_status = 'PENDING'
      AND owner_user_id IS NOT NULL
      AND (next_retry_at IS NULL OR next_retry_at <= ?)
    ORDER BY CASE
      WHEN operation = 'DELETE' THEN CASE table_name
        WHEN 'messages' THEN 0
        WHEN 'conversations' THEN 1
        WHEN 'workspaces' THEN 2
        WHEN 'users' THEN 3
        ELSE 10
      END
      ELSE CASE table_name
        WHEN 'users' THEN 0
        WHEN 'workspaces' THEN 1
        WHEN 'conversations' THEN 2
        WHEN 'messages' THEN 3
        ELSE 10
      END
    END ASC, created_at ASC, event_id ASC
    LIMIT ?
  `);
  const markDelivered = sqliteConnection.prepare(`
    UPDATE app_backup_sync_queue
    SET sync_status = 'DELIVERED', delivered_at = ?, last_error = NULL, next_retry_at = NULL
    WHERE event_id = ? AND sync_status = 'PENDING'
  `);
  const markConflict = sqliteConnection.prepare(`
    UPDATE app_backup_sync_queue
    SET sync_status = 'CONFLICT', last_error = ?, next_retry_at = NULL
    WHERE event_id = ? AND sync_status = 'PENDING'
  `);
  const markRetry = sqliteConnection.prepare(`
    UPDATE app_backup_sync_queue
    SET attempts = attempts + 1,
        sync_status = CASE WHEN attempts + 1 >= ? THEN 'DEAD' ELSE 'PENDING' END,
        last_error = ?,
        next_retry_at = CASE WHEN attempts + 1 >= ? THEN NULL ELSE ? END
    WHERE event_id = ? AND sync_status = 'PENDING'
  `);

  function normalizeEvent(row) {
    return {
      eventId: row.event_id,
      deviceId: row.device_id,
      sourceDatabase: row.source_database,
      tableName: row.table_name,
      operation: row.operation,
      primaryKey: parseJson(row.primary_key_json, "primary_key"),
      record: row.row_json === null ? null : parseJson(cipher ? cipher.decrypt(row.row_json, "queue.row_json") : row.row_json, "row"),
      createdAt: row.created_at,
    };
  }

  function retryAt(attempt) {
    const wait = Math.min(maxRetryMs, baseRetryMs * (2 ** Math.max(0, attempt)));
    return new Date(now().getTime() + wait).toISOString();
  }

  async function runOnce() {
    if (!transport || typeof transport.sendBatch !== "function") {
      return { status: "disabled", reason: "SYNC_TRANSPORT_NOT_CONFIGURED", selected: 0, delivered: 0, conflicts: 0, retried: 0, dead: 0 };
    }
    const timestamp = now().toISOString();
    const candidates = selectPending.all(timestamp, batchSize).filter((row) =>
      typeof isUserAuthenticated !== "function" || isUserAuthenticated({ userId: row.owner_user_id }) === true
    );
    if (!candidates.length) return { status: "idle", selected: 0, delivered: 0, conflicts: 0, retried: 0, dead: 0 };
    // One authenticated account/device per request. Never mix users in a batch.
    const firstOwner = candidates[0].owner_user_id;
    const firstDevice = candidates[0].device_id;
    const rows = candidates.filter((row) =>
      row.owner_user_id === firstOwner && row.device_id === firstDevice
    );
    const events = rows.map(normalizeEvent);
    let response;
    try {
      response = await transport.sendBatch({ userId: firstOwner, deviceId: events[0].deviceId, events });
    } catch (error) {
      response = { acceptedEventIds: [], conflicts: [], error };
    }

    const accepted = new Set(Array.isArray(response?.acceptedEventIds) ? response.acceptedEventIds : []);
    const conflicts = new Map((Array.isArray(response?.conflicts) ? response.conflicts : [])
      .filter((item) => item?.eventId)
      .map((item) => [item.eventId, String(item.reason || "REMOTE_CONFLICT")]));

    let delivered = 0, conflictCount = 0, retried = 0, dead = 0;
    const apply = sqliteConnection.transaction(() => {
      for (const row of rows) {
        if (accepted.has(row.event_id)) {
          delivered += markDelivered.run(now().toISOString(), row.event_id).changes;
          continue;
        }
        if (conflicts.has(row.event_id)) {
          conflictCount += markConflict.run(conflicts.get(row.event_id), row.event_id).changes;
          continue;
        }
        const message = response?.error?.message || "SYNC_ACK_MISSING";
        const nextAttempt = row.attempts + 1;
        const isDead = nextAttempt >= maxAttempts;
        const result = markRetry.run(maxAttempts, message, maxAttempts, retryAt(row.attempts), row.event_id);
        if (result.changes) {
          if (isDead) dead += 1;
          else retried += 1;
        }
      }
    });
    apply();
    logger?.info?.("database.sqlite.backup.sync_batch", {
      selected: rows.length, delivered, conflicts: conflictCount, retried, dead,
    });
    return { status: "completed", selected: rows.length, delivered, conflicts: conflictCount, retried, dead };
  }

  return Object.freeze({ runOnce });
}
