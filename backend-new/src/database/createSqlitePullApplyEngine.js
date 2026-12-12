import { createHash } from "node:crypto";

const quote = (value) => "\"" + String(value).replaceAll('"', '""') + "\"";
const stableJson = (value) => {
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableJson(value[key])).join(",") + "}";
  return JSON.stringify(value);
};

function modelTable(model) {
  const value = model.getTableName();
  return typeof value === "string" ? value : value.tableName;
}

function modelDefinition(model) {
  const attributes = model.getAttributes();
  const fields = Object.entries(attributes).map(([name, attribute]) => ({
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
export function createSqlitePullApplyEngine({ sqliteConnection, modelsBySource, now = () => new Date() } = {}) {
  if (!sqliteConnection?.prepare || typeof sqliteConnection.transaction !== "function") {
    throw new TypeError("A writable better-sqlite3 connection is required.");
  }
  const definitions = new Map();
  for (const [source, models] of Object.entries(modelsBySource || {})) {
    for (const model of Object.values(models || {})) {
      if (!model || typeof model.getAttributes !== "function" || typeof model.getTableName !== "function") continue;
      const definition = modelDefinition(model);
      definitions.set(source + ":" + definition.table, definition);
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
  `);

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

  function validateOwner(userId, record, table) {
    if (table === "users") return Number(record?.id) === userId;
    const ownerFields = ["user_id", "owner_user_id", "created_by", "created_by_user_id"];
    const present = ownerFields.filter((field) => Object.hasOwn(record || {}, field));
    if (present.some((field) => Number(record[field]) !== userId)) return false;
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
    if (!/^\\d+$/.test(cursorText) || !Number.isSafeInteger(Number(cursorText))) throw new TypeError("Invalid next sync cursor.");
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
          if (existingRow) { status = "CONFLICT"; reason = "LOCAL_ROW_EXISTS_DELETE_NOT_APPLIED"; }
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
        insertInbox.run(owner, event.eventId, source, table, payloadHash, status, reason, now().toISOString());
        if (status === "CONFLICT") conflicts += 1;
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

  function getPersistedCursor({ userId, deviceId } = {}) {
    const row = getCursor.get(Number(userId), deviceId);
    return row?.cursor || "0";
  }

  return Object.freeze({ applyPage, getPersistedCursor });
}
