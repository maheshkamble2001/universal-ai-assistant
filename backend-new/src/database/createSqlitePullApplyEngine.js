import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";
import { createHash } from "node:crypto";

const INTERNAL_SYNC_TABLES = new Set(["app_sqlite_sync_devices", "app_sqlite_sync_events"]);

const quote = (value) => "\"" + String(value).replaceAll('"', '""') + "\"";
const stableJson = (value) => {
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableJson(value[key])).join(",") + "}";
  return JSON.stringify(value);
};

function collectModels(value, output = [], seen = new Set()) {
  if (!value || (typeof value !== "object" && typeof value !== "function") || seen.has(value)) return output;
  seen.add(value);
  if (typeof value.getAttributes === "function" && typeof value.getTableName === "function") {
    output.push(value);
    return output;
  }
  for (const child of Object.values(value)) collectModels(child, output, seen);
  return output;
}

function modelTable(model) {
  const value = model.getTableName();
  return typeof value === "string" ? value : value.tableName;
}

function modelDefinition(model) {
  const attributes = model.getAttributes();
  const fields = Object.entries(attributes).filter(([, attribute]) => String(attribute.type?.key || "").toUpperCase() !== "VIRTUAL").map(([name, attribute]) => ({
    name, field: attribute.field || name, primaryKey: attribute.primaryKey === true,
  }));
  const primary = fields.filter((field) => field.primaryKey);
  if (!primary.length) throw Object.assign(new Error("Sync model has no primary key."), { code: "SQLITE_SYNC_MODEL_INVALID" });
  return { table: modelTable(model), fields, primary };
}

function normalizeValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value && typeof value === "object") return stableJson(value);
  return value;
}

/**
 * Applies one downloaded page atomically. Existing divergent rows are never
 * overwritten or deleted: they are recorded as conflicts. Cursor advances
 * only after every event has either been applied or durably marked conflict.
 */
export function createSqlitePullApplyEngine({ sqliteConnection, modelsBySource, now = () => new Date(), encryptionKey = null, payloadCipher = null } = {}) {
  if (!sqliteConnection?.prepare || typeof sqliteConnection.transaction !== "function") {
    throw new TypeError("A writable better-sqlite3 connection is required.");
  }
  const cipher = payloadCipher || (encryptionKey ? createSqlitePayloadCipher({ encryptionKey }) : null);
  const definitions = new Map();
  for (const [source, models] of Object.entries(modelsBySource || {})) {
    for (const model of collectModels(models)) {
      const definition = modelDefinition(model);
      if (!INTERNAL_SYNC_TABLES.has(definition.table)) definitions.set(source + ":" + definition.table, definition);
    }
  }
  if (!definitions.size) throw new TypeError("At least one registered backup model is required.");

  sqliteConnection.exec(`
    CREATE TABLE IF NOT EXISTS app_backup_sync_inbox (
      owner_user_id INTEGER NOT NULL,
      event_id TEXT NOT NULL,
      source_database TEXT NOT NULL,
      table_name TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      apply_status TEXT NOT NULL CHECK (apply_status IN ('APPLIED', 'CONFLICT')),
      conflict_reason TEXT,
      applied_at TEXT NOT NULL,
      PRIMARY KEY (owner_user_id, event_id)
    );
    CREATE TABLE IF NOT EXISTS app_backup_sync_cursors (
      owner_user_id INTEGER NOT NULL,
      device_id TEXT NOT NULL,
      cursor TEXT NOT NULL DEFAULT '0',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_user_id, device_id)
    );
    CREATE TABLE IF NOT EXISTS app_backup_sync_conflicts (
      conflict_id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      device_id TEXT NOT NULL,
      event_id TEXT NOT NULL,
      source_database TEXT NOT NULL,
      table_name TEXT NOT NULL,
      operation TEXT NOT NULL,
      primary_key_json TEXT NOT NULL,
      remote_record_json TEXT,
      payload_hash TEXT NOT NULL,
      conflict_reason TEXT NOT NULL,
      resolution_status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (resolution_status IN ('PENDING', 'LOCAL_WINS', 'REMOTE_WINS')),
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      UNIQUE (owner_user_id, event_id)
    );
  `);
  if (cipher) {
    const legacyConflicts = sqliteConnection.prepare("SELECT conflict_id, remote_record_json FROM app_backup_sync_conflicts WHERE remote_record_json IS NOT NULL").all();
    const migrateConflict = sqliteConnection.prepare("UPDATE app_backup_sync_conflicts SET remote_record_json = ? WHERE conflict_id = ?");
    sqliteConnection.transaction(() => {
      for (const row of legacyConflicts) if (!cipher.isEncrypted(row.remote_record_json)) {
        migrateConflict.run(cipher.encrypt(row.remote_record_json, "conflict.remote_record_json"), row.conflict_id);
      }
    })();
  }

  const getCursor = sqliteConnection.prepare(
    "SELECT cursor FROM app_backup_sync_cursors WHERE owner_user_id = ? AND device_id = ?"
  );
  const getInbox = sqliteConnection.prepare(
    "SELECT payload_hash, apply_status, conflict_reason FROM app_backup_sync_inbox WHERE owner_user_id = ? AND event_id = ?"
  );
  const insertInbox = sqliteConnection.prepare(`
    INSERT INTO app_backup_sync_inbox
      (owner_user_id, event_id, source_database, table_name, payload_hash, apply_status, conflict_reason, applied_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertConflict = sqliteConnection.prepare(`
    INSERT INTO app_backup_sync_conflicts
      (owner_user_id, device_id, event_id, source_database, table_name, operation,
       primary_key_json, remote_record_json, payload_hash, conflict_reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const listConflictsStatement = sqliteConnection.prepare(`
    SELECT conflict_id, owner_user_id, device_id, event_id, source_database, table_name,
      operation, primary_key_json, remote_record_json, conflict_reason, resolution_status, created_at
    FROM app_backup_sync_conflicts
    WHERE owner_user_id = ? AND resolution_status = 'PENDING'
    ORDER BY conflict_id
    LIMIT ?
  `);

  function validateOwner(userId, record, table) {
    if (table === "users") return Number(record?.id) === userId;
    const ownerFields = ["user_id", "owner_user_id", "created_by", "created_by_user_id"];
    const present = ownerFields
      .filter((field) => Object.hasOwn(record || {}, field))
      .map((field) => Number(record[field]))
      .filter((value) => Number.isSafeInteger(value) && value > 0);
    if (present.some((value) => value !== userId)) return false;
    if (present.length) return true;
    if (table === "messages" && Number.isSafeInteger(Number(record?.conversation_id))) {
      const owner = sqliteConnection.prepare("SELECT user_id FROM conversations WHERE id = ?").get(Number(record.conversation_id));
      return Number(owner?.user_id) === userId;
    }
    // The central service only accepts events attached to an authenticated owner.
    return true;
  }

  function applyPage({ userId, deviceId, events, nextCursor } = {}) {
    const owner = Number(userId);
    if (!Number.isSafeInteger(owner) || owner <= 0) throw new TypeError("A valid owner userId is required.");
    if (typeof deviceId !== "string" || !deviceId.trim()) throw new TypeError("A deviceId is required.");
    if (!Array.isArray(events) || events.length > 100) throw new TypeError("A sync page must contain at most 100 events.");
    const cursorText = String(nextCursor ?? "0");
    if (!/^\d+$/.test(cursorText) || !Number.isSafeInteger(Number(cursorText))) throw new TypeError("Invalid next sync cursor.");
    const current = getCursor.get(owner, deviceId)?.cursor || "0";
    const currentNumber = Number(current);
    const pageCursor = Number(cursorText);
    if (pageCursor < currentNumber) throw Object.assign(new Error("Sync cursor cannot move backwards."), { code: "SQLITE_SYNC_CURSOR_REGRESSION" });
    const lastEventCursor = events.length ? Number(events[events.length - 1]?.cursor) : currentNumber;
    if (!Number.isSafeInteger(lastEventCursor) || pageCursor !== lastEventCursor) {
      throw Object.assign(new Error("The page cursor must match the last event cursor."), { code: "SQLITE_SYNC_PAGE_CURSOR_INVALID" });
    }

    let applied = 0, conflicts = 0, duplicates = 0;
    const run = sqliteConnection.transaction(() => {
      let previousEventCursor = currentNumber;
      for (const event of events) {
        const eventCursor = Number(event?.cursor);
        if (!Number.isSafeInteger(eventCursor) || eventCursor <= 0 || eventCursor < previousEventCursor || eventCursor > pageCursor) {
          throw Object.assign(new Error("Downloaded events have an invalid cursor order."), { code: "SQLITE_SYNC_EVENT_CURSOR_INVALID" });
        }
        previousEventCursor = eventCursor;
        if (typeof event.eventId !== "string" || !event.eventId.trim()) throw new TypeError("A sync eventId is required.");
        const source = String(event.sourceDatabase || "");
        const table = String(event.tableName || "");
        const definition = definitions.get(source + ":" + table);
        if (!definition) throw Object.assign(new Error("Downloaded event targets an unregistered SQLite table."), { code: "SQLITE_SYNC_TABLE_NOT_ALLOWED" });
        if (!["INSERT", "UPDATE", "UPSERT", "DELETE"].includes(String(event.operation).toUpperCase())) {
          throw Object.assign(new Error("Unsupported downloaded operation."), { code: "SQLITE_SYNC_OPERATION_INVALID" });
        }
        const payloadHash = String(event.payloadHash || createHash("sha256").update(stableJson({ primaryKey: event.primaryKey, record: event.record ?? null })).digest("hex"));
        const existingInbox = getInbox.get(owner, event.eventId);
        if (existingInbox) {
          if (existingInbox.payload_hash !== payloadHash) throw Object.assign(new Error("A previously applied eventId was reused with different content."), { code: "SQLITE_SYNC_EVENT_ID_COLLISION" });
          duplicates += 1;
          if (existingInbox.apply_status === "CONFLICT") conflicts += 1;
          else applied += 1;
          continue;
        }

        const primaryKey = event.primaryKey;
        if (!primaryKey || typeof primaryKey !== "object" || Array.isArray(primaryKey)) throw new TypeError("A sync primaryKey object is required.");
        for (const key of definition.primary) {
          if (!Object.hasOwn(primaryKey, key.field) || primaryKey[key.field] === null || primaryKey[key.field] === undefined) {
            throw Object.assign(new Error("Downloaded primary key does not match the registered model."), { code: "SQLITE_SYNC_PRIMARY_KEY_INVALID" });
          }
        }
        if (Object.keys(primaryKey).length !== definition.primary.length) throw Object.assign(new Error("Downloaded primary key contains unexpected fields."), { code: "SQLITE_SYNC_PRIMARY_KEY_INVALID" });

        const where = definition.primary.map((key) => quote(key.field) + " = ?").join(" AND ");
        const keyValues = definition.primary.map((key) => normalizeValue(primaryKey[key.field]));
        const existingRow = sqliteConnection.prepare("SELECT * FROM " + quote(definition.table) + " WHERE " + where).get(...keyValues);
        let status = "APPLIED", reason = null;

        if (String(event.operation).toUpperCase() === "DELETE") {
          if (existingRow) {
            const baseline = event.record;
            const allowedFields = new Set(definition.fields.map((field) => field.field));
            const baselineEntries = baseline && typeof baseline === "object" && !Array.isArray(baseline)
              ? Object.entries(baseline) : [];
            const completeBaseline = baselineEntries.length === definition.fields.length
              && baselineEntries.every(([field]) => allowedFields.has(field));
            if (!completeBaseline) {
              status = "CONFLICT";
              reason = "DELETE_BASELINE_MISSING";
            } else if (!validateOwner(owner, baseline, table)) {
              status = "CONFLICT";
              reason = "EVENT_OWNER_MISMATCH";
            } else {
              const unchanged = baselineEntries.every(([field, value]) =>
                stableJson(normalizeValue(existingRow[field])) === stableJson(normalizeValue(value))
              );
              if (unchanged) {
                sqliteConnection.prepare("DELETE FROM " + quote(definition.table) + " WHERE " + where).run(...keyValues);
              } else {
                status = "CONFLICT";
                reason = "LOCAL_ROW_DIVERGED_DELETE_NOT_APPLIED";
              }
            }
          }
        } else {
          const record = event.record;
          if (!record || typeof record !== "object" || Array.isArray(record)) throw new TypeError("UPSERT event requires a record object.");
          if (!validateOwner(owner, record, table)) { status = "CONFLICT"; reason = "EVENT_OWNER_MISMATCH"; }
          const allowedFields = new Map(definition.fields.map((field) => [field.field, field]));
          const entries = Object.entries(record);
          if (!entries.length || entries.some(([field]) => !allowedFields.has(field))) {
            throw Object.assign(new Error("Downloaded record contains fields outside the registered SQLite model."), { code: "SQLITE_SYNC_RECORD_INVALID" });
          }
          for (const key of definition.primary) {
            if (normalizeValue(record[key.field]) !== normalizeValue(primaryKey[key.field])) {
              throw Object.assign(new Error("Record primary key does not match event primary key."), { code: "SQLITE_SYNC_PRIMARY_KEY_INVALID" });
            }
          }
          if (existingRow) {
            const identical = entries.every(([field, value]) => stableJson(normalizeValue(existingRow[field])) === stableJson(normalizeValue(value)));
            if (!identical && status !== "CONFLICT") { status = "CONFLICT"; reason = "LOCAL_ROW_DIVERGED"; }
          } else if (status !== "CONFLICT") {
            const fields = entries.map(([field]) => field);
            const sql = "INSERT INTO " + quote(definition.table) + " (" + fields.map(quote).join(", ") + ") VALUES (" + fields.map(() => "?").join(", ") + ")";
            sqliteConnection.prepare(sql).run(...entries.map(([, value]) => normalizeValue(value)));
          }
        }
        const appliedAt = now().toISOString();
        insertInbox.run(owner, event.eventId, source, table, payloadHash, status, reason, appliedAt);
        if (status === "CONFLICT") {
          insertConflict.run(owner, deviceId, event.eventId, source, table,
            String(event.operation).toUpperCase(), stableJson(primaryKey),
            event.record == null ? null : (cipher ? cipher.encrypt(stableJson(event.record), "conflict.remote_record_json") : stableJson(event.record)), payloadHash, reason, appliedAt);
          conflicts += 1;
        }
        else applied += 1;
      }
      sqliteConnection.prepare(`
        INSERT INTO app_backup_sync_cursors (owner_user_id, device_id, cursor, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(owner_user_id, device_id) DO UPDATE SET cursor = excluded.cursor, updated_at = excluded.updated_at
      `).run(owner, deviceId, cursorText, now().toISOString());
    });
    run();
    return { applied, conflicts, duplicates, cursor: cursorText };
  }

  function listConflicts({ userId, limit = 100 } = {}) {
    const owner = Number(userId);
    if (!Number.isSafeInteger(owner) || owner <= 0) throw new TypeError("A valid owner userId is required.");
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new TypeError("Conflict limit must be between 1 and 500.");
    return listConflictsStatement.all(owner, limit).map((row) => ({
      ...row,
      primary_key: JSON.parse(row.primary_key_json),
      remote_record: row.remote_record_json == null ? null : JSON.parse(cipher ? cipher.decrypt(row.remote_record_json, "conflict.remote_record_json") : row.remote_record_json),
    }));
  }

  function resolveConflict({ userId, conflictId, strategy } = {}) {
    const owner = Number(userId);
    if (!Number.isSafeInteger(owner) || owner <= 0) throw new TypeError("A valid owner userId is required.");
    if (!Number.isSafeInteger(Number(conflictId)) || Number(conflictId) <= 0) throw new TypeError("A valid conflictId is required.");
    if (!["LOCAL_WINS", "REMOTE_WINS"].includes(strategy)) throw new TypeError("Conflict strategy must be LOCAL_WINS or REMOTE_WINS.");
    const run = sqliteConnection.transaction(() => {
      const conflict = sqliteConnection.prepare(
        "SELECT * FROM app_backup_sync_conflicts WHERE conflict_id = ? AND owner_user_id = ?"
      ).get(Number(conflictId), owner);
      if (!conflict) throw Object.assign(new Error("Sync conflict was not found for this owner."), { code: "SQLITE_SYNC_CONFLICT_NOT_FOUND" });
      if (conflict.resolution_status !== "PENDING") {
        if (conflict.resolution_status === strategy) return { conflictId: Number(conflictId), status: strategy, alreadyResolved: true };
        throw Object.assign(new Error("Sync conflict was already resolved using another strategy."), { code: "SQLITE_SYNC_CONFLICT_ALREADY_RESOLVED" });
      }
      if (strategy === "REMOTE_WINS") {
        const definition = definitions.get(conflict.source_database + ":" + conflict.table_name);
        if (!definition) throw Object.assign(new Error("Conflict table is no longer registered."), { code: "SQLITE_SYNC_TABLE_NOT_ALLOWED" });
        const primaryKey = JSON.parse(conflict.primary_key_json);
        const where = definition.primary.map((key) => quote(key.field) + " = ?").join(" AND ");
        const keyValues = definition.primary.map((key) => normalizeValue(primaryKey[key.field]));
        const existing = sqliteConnection.prepare("SELECT * FROM " + quote(definition.table) + " WHERE " + where).get(...keyValues);
        if (conflict.operation === "DELETE") {
          if (existing) {
            if (!validateOwner(owner, existing, conflict.table_name)) throw Object.assign(new Error("Local row ownership could not be verified; delete was blocked."), { code: "SQLITE_SYNC_CONFLICT_OWNER_UNVERIFIED" });
            sqliteConnection.prepare("DELETE FROM " + quote(definition.table) + " WHERE " + where).run(...keyValues);
          }
        } else {
          const rawRecord = conflict.remote_record_json == null ? null : (cipher ? cipher.decrypt(conflict.remote_record_json, "conflict.remote_record_json") : conflict.remote_record_json);
          const record = JSON.parse(rawRecord || "null");
          if (!record || typeof record !== "object" || Array.isArray(record) || !validateOwner(owner, record, conflict.table_name)) {
            throw Object.assign(new Error("Remote record ownership could not be verified; overwrite was blocked."), { code: "SQLITE_SYNC_CONFLICT_OWNER_UNVERIFIED" });
          }
          const allowed = new Set(definition.fields.map((field) => field.field));
          const entries = Object.entries(record);
          if (!entries.length || entries.some(([field]) => !allowed.has(field))) throw Object.assign(new Error("Remote conflict record contains unregistered fields."), { code: "SQLITE_SYNC_RECORD_INVALID" });
          const updateFields = entries.filter(([field]) => !definition.primary.some((key) => key.field === field));
          if (existing) {
            if (updateFields.length) {
              const sql = "UPDATE " + quote(definition.table) + " SET " + updateFields.map(([field]) => quote(field) + " = ?").join(", ") + " WHERE " + where;
              sqliteConnection.prepare(sql).run(...updateFields.map(([, value]) => normalizeValue(value)), ...keyValues);
            }
          } else {
            const sql = "INSERT INTO " + quote(definition.table) + " (" + entries.map(([field]) => quote(field)).join(", ") + ") VALUES (" + entries.map(() => "?").join(", ") + ")";
            sqliteConnection.prepare(sql).run(...entries.map(([, value]) => normalizeValue(value)));
          }
        }
      }
      sqliteConnection.prepare(`
        UPDATE app_backup_sync_conflicts
        SET resolution_status = ?, resolved_at = ?
        WHERE conflict_id = ? AND owner_user_id = ? AND resolution_status = 'PENDING'
      `).run(strategy, now().toISOString(), Number(conflictId), owner);
      return { conflictId: Number(conflictId), status: strategy, alreadyResolved: false };
    });
    return run();
  }

  function getPersistedCursor({ userId, deviceId } = {}) {
    const row = getCursor.get(Number(userId), deviceId);
    return row?.cursor || "0";
  }

  return Object.freeze({ applyPage, getPersistedCursor, listConflicts, resolveConflict });
}
