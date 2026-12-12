import { randomUUID } from "node:crypto";
import { createSqlitePayloadCipher } from "../../../database/createSqlitePayloadCipher.js";
function identifier(value, label) {
  const name = String(value ?? "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new TypeError(`${label} must be a safe SQLite identifier.`);
  }
  return `"${name.replaceAll('"', '""')}"`;
}

function sqliteValue(value) {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (value === null || ["string", "number", "bigint"].includes(typeof value)) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "object") return JSON.stringify(value);
  throw new TypeError("Unsupported SQLite mirror value.");
}

function tableMetadata(sqlite, tableName) {
  const table = identifier(tableName, "tableName");
  const columns = sqlite.pragma(`table_info(${table})`);
  if (!columns.length) {
    throw Object.assign(new Error(`SQLite mirror table ${tableName} does not exist.`), {
      code: "SQLITE_MIRROR_TABLE_MISSING",
      tableName,
    });
  }
  return { table, columns };
}

/**
 * Applies a model-shaped record change to its local SQLite mirror.
 * The caller must pass the exact owning table and primary-key values.
 * No schema is inferred or created here; schema initialization is separate.
 */
export function createSqliteRecordMirror({ sqlite, encryptionKey = null, payloadCipher = null } = {}) {
  if (!sqlite || typeof sqlite.prepare !== "function" || typeof sqlite.transaction !== "function") {
    throw new TypeError("A better-sqlite3 connection is required.");
  }

  const cipher = payloadCipher || (encryptionKey ? createSqlitePayloadCipher({ encryptionKey }) : null);

  function ensureSyncQueue() {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS app_backup_metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS app_backup_sync_queue (
        event_id TEXT PRIMARY KEY NOT NULL, device_id TEXT NOT NULL, owner_user_id INTEGER,
        source_database TEXT NOT NULL, table_name TEXT NOT NULL,
        operation TEXT NOT NULL CHECK (operation IN ('UPSERT', 'DELETE')),
        primary_key_json TEXT NOT NULL, row_json TEXT, sync_status TEXT NOT NULL DEFAULT 'PENDING',
        attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at TEXT NOT NULL, delivered_at TEXT
      );
    `);
    const columns = sqlite.pragma("table_info(app_backup_sync_queue)");
    if (!columns.some((column) => column.name === "owner_user_id")) sqlite.exec("ALTER TABLE app_backup_sync_queue ADD COLUMN owner_user_id INTEGER");
    if (!columns.some((column) => column.name === "next_retry_at")) sqlite.exec("ALTER TABLE app_backup_sync_queue ADD COLUMN next_retry_at TEXT");
  }

  function deviceIdForUser(ownerUserId) {
    ensureSyncQueue();
    const key = ownerUserId ? "device_id:user:" + ownerUserId : "device_id";
    const existing = sqlite.prepare("SELECT value FROM app_backup_metadata WHERE key = ?").get(key)?.value;
    if (existing) return existing;
    const value = randomUUID();
    sqlite.prepare("INSERT OR IGNORE INTO app_backup_metadata (key, value) VALUES (?, ?)").run(key, value);
    return sqlite.prepare("SELECT value FROM app_backup_metadata WHERE key = ?").get(key).value;
  }

  function resolveOwner(tableName, record, explicitOwner) {
    const explicit = Number(explicitOwner);
    const recordOwners = ["user_id", "owner_user_id", "created_by", "created_by_user_id"]
      .filter((field) => record?.[field] !== undefined && record?.[field] !== null)
      .map((field) => Number(record[field]))
      .filter((userId) => Number.isSafeInteger(userId) && userId > 0);
    if (Number.isSafeInteger(explicit) && explicit > 0) {
      if (recordOwners.some((userId) => userId !== explicit)) return null;
      if (tableName === "users" && Number(record?.id) !== explicit) return null;
      if (tableName === "messages" && Number.isSafeInteger(Number(record?.conversation_id))) {
        const conversationOwner = Number(sqlite.prepare("SELECT user_id FROM conversations WHERE id = ?").get(Number(record.conversation_id))?.user_id);
        if (Number.isSafeInteger(conversationOwner) && conversationOwner !== explicit) return null;
      }
      return explicit;
    }
    if (tableName === "users") {
      const userId = Number(record?.id);
      return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
    }
    for (const field of ["user_id", "owner_user_id", "created_by", "created_by_user_id"]) {
      const userId = Number(record?.[field]);
      if (Number.isSafeInteger(userId) && userId > 0) return userId;
    }
    if (tableName === "messages" && Number.isSafeInteger(Number(record?.conversation_id))) {
      const userId = Number(sqlite.prepare("SELECT user_id FROM conversations WHERE id = ?").get(Number(record.conversation_id))?.user_id);
      return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
    }
    return null;
  }

  function enqueueChange({ sourceDatabase, tableName, operation, primaryKey, record, ownerUserId }) {
    if (typeof sourceDatabase !== "string" || !sourceDatabase.trim()) throw new TypeError("sourceDatabase is required to queue a SQLite fallback change.");
    sourceDatabase = sourceDatabase.trim().toLowerCase();
    ensureSyncQueue();
    const owner = resolveOwner(tableName, record || {}, ownerUserId);
    const now = new Date().toISOString();
    const rowJson = record == null ? null : JSON.stringify(record, (_key, value) => typeof value === "bigint" ? value.toString() : value);
    const protectedRow = rowJson == null ? null : (cipher ? cipher.encrypt(rowJson, "queue.row_json") : rowJson);
    const primaryKeyJson = JSON.stringify(primaryKey);
    const priorEvents = sqlite.prepare(`
      SELECT row_json FROM app_backup_sync_queue
      WHERE source_database = ? AND table_name = ? AND operation = ? AND primary_key_json = ? AND owner_user_id IS ?
    `).all(sourceDatabase, tableName, operation, primaryKeyJson, owner);
    const duplicate = priorEvents.some((row) => {
      const previous = row.row_json == null ? null : (cipher ? cipher.decrypt(row.row_json, "queue.row_json") : row.row_json);
      return previous === rowJson;
    });
    if (duplicate) return;
    sqlite.prepare(`
      INSERT OR IGNORE INTO app_backup_sync_queue
        (event_id, device_id, owner_user_id, source_database, table_name, operation,
         primary_key_json, row_json, sync_status, attempts, last_error, created_at, delivered_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, NULL)
    `).run(
      randomUUID(), deviceIdForUser(owner), owner, sourceDatabase, tableName, operation,
      primaryKeyJson, protectedRow, owner ? "PENDING" : "CONFLICT",
      owner ? null : "SYNC_OWNER_UNRESOLVED; fallback change is retained locally.",
      now,
    );
  }

  function upsert({ tableName, record } = {}) {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new TypeError("record must be a plain object.");
    }
    const { table, columns } = tableMetadata(sqlite, tableName);
    const known = new Set(columns.map((column) => column.name));
    const entries = Object.entries(record).filter(([key, value]) => known.has(key) && value !== undefined);
    if (!entries.length) throw new TypeError("record has no columns present in the SQLite table.");
    const primaryKeys = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
    if (!primaryKeys.length) throw new TypeError(`SQLite table ${tableName} has no primary key.`);
    const values = Object.fromEntries(entries.map(([key, value]) => [key, sqliteValue(value)]));
    for (const key of primaryKeys) {
      if (values[key.name] === undefined || values[key.name] === null) {
        throw new TypeError(`Primary key ${key.name} is required for SQLite mirror upsert.`);
      }
    }
    const names = entries.map(([key]) => identifier(key, "column"));
    const placeholders = entries.map(() => "?");
    const conflict = primaryKeys.map((key) => identifier(key.name, "primary key")).join(", ");
    const updates = entries
      .filter(([key]) => !primaryKeys.some((primary) => primary.name === key))
      .map(([key]) => `${identifier(key, "column")} = excluded.${identifier(key, "column")}`);
    const sql = `INSERT INTO ${table} (${names.join(", ")}) VALUES (${placeholders.join(", ")}) ON CONFLICT (${conflict}) ${updates.length ? `DO UPDATE SET ${updates.join(", ")}` : "DO NOTHING"}`;
    return sqlite.prepare(sql).run(...entries.map(([key]) => values[key]));
  }

  function remove({ tableName, recordKey } = {}) {
    if (!recordKey || typeof recordKey !== "object" || Array.isArray(recordKey)) {
      throw new TypeError("recordKey must contain the table primary-key fields.");
    }
    const { table, columns } = tableMetadata(sqlite, tableName);
    const primaryKeys = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
    if (!primaryKeys.length) throw new TypeError(`SQLite table ${tableName} has no primary key.`);
    const predicates = primaryKeys.map((key) => {
      if (recordKey[key.name] === undefined || recordKey[key.name] === null) {
        throw new TypeError(`Primary key ${key.name} is required for SQLite mirror delete.`);
      }
      return `${identifier(key.name, "primary key")} = ?`;
    });
    return sqlite.prepare(`DELETE FROM ${table} WHERE ${predicates.join(" AND ")}`)
      .run(...primaryKeys.map((key) => sqliteValue(recordKey[key.name])));
  }

  function get({ tableName, recordKey } = {}) {
    const { table, columns } = tableMetadata(sqlite, tableName);
    const primary = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
    const key = typeof recordKey === "object" && recordKey !== null
      ? recordKey
      : primary.length === 1 ? { [primary[0].name]: recordKey } : null;
    if (!key) throw new TypeError("A complete primary key is required to read a SQLite mirror row.");
    const where = primary.map((column) => identifier(column.name, "primary key") + " = ?").join(" AND ");
    return sqlite.prepare("SELECT * FROM " + table + " WHERE " + where)
      .get(...primary.map((column) => sqliteValue(key[column.name])));
  }

  function upsertAndQueue({ sourceDatabase, ownerUserId, ...input } = {}) {
    return sqlite.transaction(() => {
      const result = upsert(input);
      const { table, columns } = tableMetadata(sqlite, input.tableName);
      const primary = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
      const key = Object.fromEntries(primary.map((column) => [column.name, sqliteValue(input.record[column.name])]));
      enqueueChange({ sourceDatabase, tableName: input.tableName, operation: "UPSERT", primaryKey: key, record: input.record, ownerUserId });
      return result;
    })();
  }

  function upsertAndQueueBatch(inputs = []) {
    if (!Array.isArray(inputs) || !inputs.length) throw new TypeError("A non-empty mirror batch is required.");
    return sqlite.transaction(() => inputs.map(({ sourceDatabase, ownerUserId, ...input }) => {
      const result = upsert(input);
      const { columns } = tableMetadata(sqlite, input.tableName);
      const primary = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
      const key = Object.fromEntries(primary.map((column) => [column.name, sqliteValue(input.record[column.name])]));
      enqueueChange({ sourceDatabase, tableName: input.tableName, operation: "UPSERT", primaryKey: key, record: input.record, ownerUserId });
      return result;
    }))();
  }

  function applyAndQueueBatch(inputs = []) {
    if (!Array.isArray(inputs) || !inputs.length) throw new TypeError("A non-empty mirror batch is required.");
    return sqlite.transaction(() => inputs.map(({ sourceDatabase, ownerUserId, operation = "UPSERT", ...input }) => {
      if (String(operation).toUpperCase() === "DELETE") {
        return removeAndQueue({ ...input, sourceDatabase, ownerUserId });
      }
      const result = upsert(input);
      const { columns } = tableMetadata(sqlite, input.tableName);
      const primary = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
      const key = Object.fromEntries(primary.map((column) => [column.name, sqliteValue(input.record[column.name])]));
      enqueueChange({ sourceDatabase, tableName: input.tableName, operation: "UPSERT", primaryKey: key, record: input.record, ownerUserId });
      return result;
    }))();
  }

  function removeAndQueue({ sourceDatabase, ownerUserId, ...input } = {}) {
    return sqlite.transaction(() => {
      const { table, columns } = tableMetadata(sqlite, input.tableName);
      const primary = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
      const key = typeof input.recordKey === "object" && input.recordKey !== null
        ? input.recordKey
        : primary.length === 1 ? { [primary[0].name]: input.recordKey } : null;
      if (!key) throw new TypeError("Composite primary keys require an object recordKey.");
      const normalizedKey = Object.fromEntries(primary.map((column) => [column.name, sqliteValue(key[column.name])]));
      const where = primary.map((column) => identifier(column.name, "primary key") + " = ?").join(" AND ");
      const before = sqlite.prepare("SELECT * FROM " + table + " WHERE " + where)
        .get(...primary.map((column) => normalizedKey[column.name]));
      const result = remove({ ...input, recordKey: key });
      enqueueChange({
        sourceDatabase, tableName: input.tableName, operation: "DELETE",
        primaryKey: normalizedKey, record: before || input.expectedRecord || null, ownerUserId,
      });
      return result;
    })();
  }

  return Object.freeze({
    upsert(input) { return sqlite.transaction(() => upsert(input))(); },
    remove(input) { return sqlite.transaction(() => remove(input))(); },
    upsertAndQueue,
    upsertAndQueueBatch,
    applyAndQueueBatch,
    removeAndQueue,
    get,
  });
}
