import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";
import { randomUUID } from "node:crypto";

const quote = (value) => "\"" + String(value).replaceAll('"', '""') + "\"";

const EXCLUDED_TABLES = new Set([
  "app_sqlite_sync_devices", "app_sqlite_sync_events",
  "app_backup_sync_queue", "app_backup_sync_inbox", "app_backup_sync_cursors",
  "app_backup_sync_conflicts", "app_backup_metadata",
]);
function shouldMirror(model) {
  const name = tableName(model);
  return !EXCLUDED_TABLES.has(name) && !name.startsWith("SequelizeMeta");
}

function tableName(model) {
  const value = model.getTableName();
  return typeof value === "string" ? value : value.tableName;
}

function encode(value) {
  if (value === undefined) return null;
  if (value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "object") return JSON.stringify(value, (_key, item) => typeof item === "bigint" ? item.toString() : item);
  return value;
}

function plain(instance) {
  return instance?.get ? instance.get({ plain: true }) : instance;
}

function resolveOwnerUserId(name, row, sqliteConnection) {
  const candidates = name === "users"
    ? [row.id]
    : [row.user_id, row.owner_user_id, row.created_by, row.created_by_user_id];
  for (const value of candidates) {
    const id = Number(value);
    if (Number.isSafeInteger(id) && id > 0) return id;
  }
  if (name === "messages" && Number.isSafeInteger(Number(row.conversation_id))) {
    const conversation = sqliteConnection.prepare(
      "SELECT user_id FROM conversations WHERE id = ?"
    ).get(Number(row.conversation_id));
    const id = Number(conversation?.user_id);
    if (Number.isSafeInteger(id) && id > 0) return id;
  }
  return null;
}

function scheduleAfterCommit(options, callback) {
  if (options?.transaction && typeof options.transaction.afterCommit === "function") {
    options.transaction.afterCommit(callback);
    return;
  }
  return callback();
}

/**
 * Mirrors newly created Sequelize rows into local SQLite and records every
 * model mutation in a durable sync queue. Existing local rows are never
 * overwritten or deleted automatically; those events are marked CONFLICT.
 * This is post-primary-commit capture, not a distributed atomic transaction.
 */
export function installSqliteModelMirror({ sqliteConnection, sequelizeConnections = [], getSequelizeConnections = null, logger = console, encryptionKey = null, payloadCipher = null } = {}) {
  if (!sqliteConnection || typeof sqliteConnection.prepare !== "function" || typeof sqliteConnection.transaction !== "function") {
    throw new TypeError("A writable better-sqlite3 connection is required.");
  }

  sqliteConnection.exec(`
    CREATE TABLE IF NOT EXISTS app_backup_metadata (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_backup_sync_queue (
      event_id TEXT PRIMARY KEY NOT NULL,
      device_id TEXT NOT NULL,
      owner_user_id INTEGER,
      source_database TEXT NOT NULL,
      table_name TEXT NOT NULL,
      operation TEXT NOT NULL CHECK (operation IN ('UPSERT', 'DELETE')),
      primary_key_json TEXT NOT NULL,
      row_json TEXT,
      sync_status TEXT NOT NULL DEFAULT 'PENDING',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL,
      delivered_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_app_backup_sync_queue_pending
      ON app_backup_sync_queue(sync_status, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_app_backup_sync_queue_idempotent
      ON app_backup_sync_queue(source_database, table_name, operation, primary_key_json, ifnull(row_json, ''));
  `);

  const queueColumns = sqliteConnection.pragma("table_info(app_backup_sync_queue)");
  if (!queueColumns.some((column) => column.name === "owner_user_id")) {
    sqliteConnection.exec("ALTER TABLE app_backup_sync_queue ADD COLUMN owner_user_id INTEGER");
  }
  const legacyDeviceId = sqliteConnection.prepare(
    "SELECT value FROM app_backup_metadata WHERE key = ?"
  ).get("device_id")?.value || randomUUID();
  sqliteConnection.prepare(
    "INSERT OR IGNORE INTO app_backup_metadata (key, value) VALUES (?, ?)"
  ).run("device_id", legacyDeviceId);
  function deviceIdForUser(userId) {
    if (!userId) return legacyDeviceId;
    const key = "device_id:user:" + userId;
    const existing = sqliteConnection.prepare(
      "SELECT value FROM app_backup_metadata WHERE key = ?"
    ).get(key)?.value;
    if (existing) return existing;
    const value = randomUUID();
    sqliteConnection.prepare(
      "INSERT OR IGNORE INTO app_backup_metadata (key, value) VALUES (?, ?)"
    ).run(key, value);
    return sqliteConnection.prepare(
      "SELECT value FROM app_backup_metadata WHERE key = ?"
    ).get(key).value;
  }

  const cipher = payloadCipher || (encryptionKey ? createSqlitePayloadCipher({ encryptionKey }) : null);
  if (cipher) {
    const legacyRows = sqliteConnection.prepare("SELECT event_id, row_json FROM app_backup_sync_queue WHERE row_json IS NOT NULL").all();
    const migratePayload = sqliteConnection.prepare("UPDATE app_backup_sync_queue SET row_json = ? WHERE event_id = ?");
    sqliteConnection.transaction(() => {
      for (const row of legacyRows) if (!cipher.isEncrypted(row.row_json)) migratePayload.run(cipher.encrypt(row.row_json, "queue.row_json"), row.event_id);
    })();
  }
  const installed = new WeakSet();
  const completedSnapshotModels = new Set();
  const installedDatabases = new Set();
  let activeConnections = [...sequelizeConnections];
  let hookedModels = 0;
  let hookedDatabases = 0;

  function persist(model, databaseId, operation, instance) {
    const name = tableName(model);
    const attributes = model.getAttributes();
    const columns = sqliteConnection.pragma("table_info(" + quote(name) + ")");
    const available = new Set(columns.map((column) => column.name));
    if (!available.size) throw new Error("SQLite mirror table is missing: " + name);

    const primary = Object.entries(attributes)
      .filter(([, attribute]) => attribute.primaryKey)
      .map(([key, attribute]) => ({ key, field: attribute.field || key }));
    if (!primary.length) throw new Error("SQLite mirror requires a primary key: " + name);

    const raw = plain(instance) || {};
    const row = {};
    for (const [key, attribute] of Object.entries(attributes)) {
      const field = attribute.field || key;
      if (available.has(field) && Object.hasOwn(raw, key)) row[field] = encode(raw[key]);
    }
    const keyValues = {};
    for (const key of primary) {
      const value = Object.hasOwn(raw, key.key) ? raw[key.key] : raw[key.field];
      if (value === undefined || value === null) throw new Error("Missing primary key " + key.field + " for " + name);
      keyValues[key.field] = encode(value);
    }

    const now = new Date().toISOString();
    const ownerUserId = resolveOwnerUserId(name, row, sqliteConnection);
    const event = {
      event_id: randomUUID(),
      device_id: deviceIdForUser(ownerUserId),
      owner_user_id: ownerUserId,
      source_database: databaseId,
      table_name: name,
      operation,
      primary_key_json: JSON.stringify(keyValues),
      row_json: cipher ? cipher.encrypt(JSON.stringify(row, (_key, value) => typeof value === "bigint" ? value.toString() : value), "queue.row_json") : JSON.stringify(row, (_key, value) => typeof value === "bigint" ? value.toString() : value),
      sync_status: ownerUserId ? "PENDING" : "CONFLICT",
      attempts: 0,
      last_error: ownerUserId ? null : "SYNC_OWNER_UNRESOLVED; event is retained locally and excluded from remote sync.",
      created_at: now,
      delivered_at: null,
    };

    sqliteConnection.transaction(() => {
      const where = primary.map((key) => quote(key.field) + " = ?").join(" AND ");
      const primaryKeyJson = JSON.stringify(keyValues);
      const existingLocalRow = sqliteConnection.prepare("SELECT 1 FROM " + quote(name) + " WHERE " + where).get(...primary.map((key) => keyValues[key.field]));
      const previouslyMirrored = Boolean(sqliteConnection.prepare(
        "SELECT 1 FROM app_backup_sync_queue WHERE source_database = ? AND table_name = ? AND primary_key_json = ? AND operation = 'UPSERT' AND sync_status != 'CONFLICT' LIMIT 1"
      ).get(databaseId, name, primaryKeyJson));

      if (existingLocalRow && !previouslyMirrored) {
        event.sync_status = "CONFLICT";
        event.last_error = "LOCAL_ROW_ALREADY_EXISTS; existing SQLite data was preserved for reconciliation.";
      }
      if (existingLocalRow && event.sync_status === "CONFLICT") {
        // Preserve an existing local row until an explicit reconciliation resolves the conflict.
      } else if (operation === "DELETE") {
        // Keep the local snapshot untouched until the delete tombstone is reconciled.
      } else {
        const fields = Object.keys(row);
        if (!fields.length) throw new Error("No compatible columns to mirror for " + name);
        const conflict = primary.map((key) => quote(key.field)).join(", ");
        const updates = fields
          .filter((field) => !primary.some((key) => key.field === field))
          .map((field) => quote(field) + " = excluded." + quote(field));
        const action = previouslyMirrored && updates.length
          ? "DO UPDATE SET " + updates.join(", ")
          : "DO NOTHING";
        const sql = "INSERT INTO " + quote(name) + " (" + fields.map(quote).join(", ") + ") VALUES (" +
          fields.map(() => "?").join(", ") + ") ON CONFLICT (" + conflict + ") " + action;
        sqliteConnection.prepare(sql).run(...fields.map((field) => row[field]));
      }
      const existingEvents = operation === "UPSERT"
        ? sqliteConnection.prepare(`
            SELECT row_json FROM app_backup_sync_queue
            WHERE source_database = ? AND table_name = ? AND operation = 'UPSERT'
              AND primary_key_json = ?
          `).all(databaseId, name, primaryKeyJson)
        : [];
      const equivalentEventExists = existingEvents.some((queued) => {
        const queuedJson = queued.row_json == null ? null : (cipher ? cipher.decrypt(queued.row_json, "queue.row_json") : queued.row_json);
        const currentJson = event.row_json == null ? null : (cipher ? cipher.decrypt(event.row_json, "queue.row_json") : event.row_json);
        return queuedJson === currentJson;
      });
      if (!equivalentEventExists) {
      sqliteConnection.prepare(`
        INSERT OR IGNORE INTO app_backup_sync_queue
          (event_id, device_id, owner_user_id, source_database, table_name, operation, primary_key_json,
           row_json, sync_status, attempts, last_error, created_at, delivered_at)
        VALUES
          (@event_id, @device_id, @owner_user_id, @source_database, @table_name, @operation, @primary_key_json,
           @row_json, @sync_status, @attempts, @last_error, @created_at, @delivered_at)
      `).run(event);
      }
    })();
  }

  function installHooks(connections) {
    for (const entry of connections) {
      const databaseId = entry.id;
      const sequelize = entry.sequelize;
      if (!databaseId || !sequelize?.models) continue;
      if (!installedDatabases.has(databaseId)) {
        installedDatabases.add(databaseId);
        hookedDatabases += 1;
      }
      for (const model of Object.values(sequelize.models)) {
        if (!model || !shouldMirror(model) || installed.has(model) || typeof model.addHook !== "function") continue;
        installed.add(model);
        hookedModels += 1;

        for (const hook of ["afterCreate", "afterUpdate"]) {
          model.addHook(hook, (instance, options = {}) => scheduleAfterCommit(
            options, () => persist(model, databaseId, "UPSERT", instance),
          ));
        }
        model.addHook("afterDestroy", (instance, options = {}) => scheduleAfterCommit(
          options, () => persist(model, databaseId, "DELETE", instance),
        ));
        model.addHook("afterUpsert", (values, options = {}) => scheduleAfterCommit(
          options, () => persist(model, databaseId, "UPSERT", values),
        ));
        model.addHook("afterBulkCreate", (instances, options = {}) => scheduleAfterCommit(
          options, () => instances.forEach((instance) => persist(model, databaseId, "UPSERT", instance)),
        ));
        model.addHook("afterBulkUpdate", async (options = {}) => {
          const apply = async () => {
            const rows = await model.findAll({ where: options.where });
            for (const row of rows) persist(model, databaseId, "UPSERT", row);
          };
          return scheduleAfterCommit(options, apply);
        });
        model.addHook("beforeBulkDestroy", async (options = {}) => {
          options.__sqliteBackupRows = await model.findAll({
            where: options.where,
            transaction: options.transaction,
          });
        });
        model.addHook("afterBulkDestroy", (options = {}) => scheduleAfterCommit(
          options,
          () => (options.__sqliteBackupRows || []).forEach((instance) => persist(model, databaseId, "DELETE", instance)),
        ));
      }
    }
  }

  installHooks(activeConnections);

  async function performBootstrapExistingRows({ batchSize = 200, maxRowsPerModel = Number.MAX_SAFE_INTEGER } = {}) {
    if (typeof getSequelizeConnections === "function") {
      const refreshed = getSequelizeConnections();
      activeConnections = Array.isArray(refreshed) ? refreshed : [];
      installHooks(activeConnections);
    }
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 1000) throw new TypeError("Snapshot batchSize must be between 1 and 1000.");
    if (!Number.isSafeInteger(maxRowsPerModel) || maxRowsPerModel < 1) throw new TypeError("maxRowsPerModel must be a positive integer.");
    let scanned = 0, mirrored = 0, skipped = 0, failedModels = 0;
    const modelResults = [];
    const snapshotCandidates = [];
    for (const entry of activeConnections) {
      for (const model of Object.values(entry.sequelize?.models || {})) {
        if (model && shouldMirror(model) && typeof model.findAll === "function") {
          snapshotCandidates.push({ databaseId: entry.id, model });
        }
      }
    }
    const snapshotPriority = { users: 0, workspaces: 1, conversations: 2, messages: 3 };
    snapshotCandidates.sort((left, right) =>
      (snapshotPriority[tableName(left.model)] ?? 10) - (snapshotPriority[tableName(right.model)] ?? 10)
    );
    for (const candidate of snapshotCandidates) {
      const { databaseId, model } = candidate;
      const snapshotKey = databaseId + ":" + tableName(model);
      if (completedSnapshotModels.has(snapshotKey)) continue;
      const attributes = model.getAttributes();
        const primary = Object.entries(attributes).filter(([, attribute]) => attribute.primaryKey);
        if (!primary.length) { skipped += 1; continue; }
        const order = primary.map(([name]) => [name, "ASC"]);
        let offset = 0, modelScanned = 0, modelMirrored = 0;
        try {
          while (modelScanned < maxRowsPerModel) {
            const rows = await model.findAll({
              limit: Math.min(batchSize, maxRowsPerModel - modelScanned),
              offset,
              order,
              raw: false,
            });
            if (!rows.length) break;
            for (const row of rows) {
              persist(model, databaseId, "UPSERT", row);
              modelMirrored += 1;
            }
            modelScanned += rows.length;
            offset += rows.length;
            if (rows.length < batchSize) break;
          }
          scanned += modelScanned;
          mirrored += modelMirrored;
          completedSnapshotModels.add(snapshotKey);
          modelResults.push({ databaseId, table: tableName(model), scanned: modelScanned, mirrored: modelMirrored });
        } catch (error) {
          failedModels += 1;
          logger?.warn?.("database.sqlite.model_mirror.snapshot_model_failed", {
            databaseId, table: tableName(model), code: error?.code || "SQLITE_SNAPSHOT_MODEL_FAILED",
            message: error?.message,
          });
          modelResults.push({ databaseId, table: tableName(model), failed: true, scanned: modelScanned });
        }
      }
    }
    return { scanned, mirrored, skipped, failedModels, availableDatabases: activeConnections.length, hookedDatabases, hookedModels, models: modelResults };
  }

  let snapshotPromise = null;
  async function bootstrapExistingRows(options = {}) {
    if (snapshotPromise) return snapshotPromise;
    snapshotPromise = performBootstrapExistingRows(options);
    try {
      return await snapshotPromise;
    } finally {
      snapshotPromise = null;
    }
  }

  logger?.info?.("database.sqlite.model_mirror.installed", { hookedDatabases, hookedModels });
  return Object.freeze({ deviceId: legacyDeviceId, get hookedDatabases() { return hookedDatabases; }, get hookedModels() { return hookedModels; }, bootstrapExistingRows });
}
