import {createSqliteWriteJournal} from "../backup/createSqliteWriteJournal.js";
import {createSqliteRecordMirror} from "../backup/createSqliteRecordMirror.js";
import {DatabaseConnectionManager} from "./connectionManager.js";
import {registerDefaultDatabaseAdapters} from "../infrastructure/adapters/adapterRegistry.js";
import {createDatabaseFailoverExecutor,isTransientDatabaseFailure} from "./createDatabaseFailoverExecutor.js";

function modelTableName(model) {
  const value = model.getTableName();
  return typeof value === "string" ? value : value.tableName;
}

function normalizeModelRecord(model, record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return record;
  const attributes = model.getAttributes();
  const byField = new Map(Object.entries(attributes).map(([name, attribute]) => [attribute.field || name, name]));
  const normalized = {};
  for (const [key, value] of Object.entries(record)) {
    const name = Object.hasOwn(attributes, key) ? key : byField.get(key);
    if (!name) throw Object.assign(new Error("Journal record contains a field outside the registered model."), { code: "SQLITE_REPLAY_FIELD_INVALID" });
    normalized[name] = value;
  }
  return normalized;
}

function replayRecordKey(model, recordKey) {
  const primary = Object.entries(model.getAttributes()).filter(([, attribute]) => attribute.primaryKey);
  if (!primary.length) throw Object.assign(new Error("Replay model has no primary key."), { code: "SQLITE_REPLAY_MODEL_INVALID" });
  let parsed;
  try { parsed = JSON.parse(recordKey); } catch { parsed = recordKey; }
  const normalized = parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? normalizeModelRecord(model, parsed)
    : parsed;
  const where = normalized && typeof normalized === "object"
    ? normalized
    : primary.length === 1 ? { [primary[0][0]]: normalized } : null;
  if (!where || primary.some(([name]) => where[name] === undefined || where[name] === null)) {
    throw Object.assign(new Error("Journal record key does not match the model primary key."), { code: "SQLITE_REPLAY_RECORD_KEY_INVALID" });
  }
  return where;
}

function recordsEqual(model, left, right) {
  if (!left || !right) return false;
  const normalized = normalizeModelRecord(model, right);
  return Object.entries(normalized).every(([key, value]) => {
    const actual = left.get ? left.get(key) : left[key];
    const normalize = (item) => item instanceof Date ? item.toISOString() : item;
    return JSON.stringify(normalize(actual)) === JSON.stringify(normalize(value));
  });
}

async function replayWithRegisteredModel(manager, entry) {
  const sequelize = manager.getSequelize(entry.primary_database);
  if (entry.payload?.__sqliteBatch === true) {
    if (entry.operation !== "INSERT" || !Array.isArray(entry.payload.records) || !entry.payload.records.length) {
      throw Object.assign(new Error("Invalid SQLite batch replay payload."), { code: "SQLITE_REPLAY_PAYLOAD_INVALID" });
    }
    return sequelize.transaction(async (transaction) => {
      const results = [];
      for (const item of entry.payload.records) {
        const model = Object.values(sequelize.models).find((candidate) =>
          candidate && typeof candidate.getTableName === "function" && modelTableName(candidate) === item.tableName
        );
        if (!model || !item.record || typeof item.record !== "object") {
          throw Object.assign(new Error("A batch replay record has no registered model or valid payload."), { code: "SQLITE_REPLAY_MODEL_NOT_FOUND" });
        }
        const record = normalizeModelRecord(model, item.record);
        const primary = Object.entries(model.getAttributes()).filter(([, attribute]) => attribute.primaryKey);
        if (!primary.length || primary.some(([name]) => record[name] === undefined || record[name] === null)) {
          throw Object.assign(new Error("Batch replay record is missing its primary key."), { code: "SQLITE_REPLAY_RECORD_KEY_INVALID" });
        }
        const where = Object.fromEntries(primary.map(([name]) => [name, record[name]]));
        const existing = await model.findOne({ where, transaction, paranoid: false });
        const itemOperation = String(item.operation || "INSERT").toUpperCase();
        if (itemOperation === "DELETE") {
          const expected = item.expectedRecord ? normalizeModelRecord(model, item.expectedRecord) : null;
          if (!existing) {
            results.push({ tableName: item.tableName, alreadyAbsent: true });
          } else if (!expected || !recordsEqual(model, existing, expected)) {
            throw Object.assign(new Error("Remote batch row changed since the local delete; automatic deletion was blocked."), { code: "SQLITE_REPLAY_CONFLICT" });
          } else {
            await model.destroy({ where, transaction, individualHooks: true });
            results.push({ tableName: item.tableName, deleted: true });
          }
        } else if (itemOperation === "INSERT") {
          if (existing) {
            if (!recordsEqual(model, existing, record)) {
              throw Object.assign(new Error("A different remote row already uses a batch replay primary key."), { code: "SQLITE_REPLAY_CONFLICT" });
            }
            results.push({ tableName: item.tableName, alreadyApplied: true });
          } else {
            await model.create(record, { transaction, hooks: true });
            results.push({ tableName: item.tableName, created: true });
          }
        } else if (itemOperation === "UPDATE") {
          const expected = item.expectedRecord ? normalizeModelRecord(model, item.expectedRecord) : null;
          if (!existing || (!recordsEqual(model, existing, record) && (!expected || !recordsEqual(model, existing, expected)))) {
            throw Object.assign(new Error("Remote batch row changed since the local update; automatic overwrite was blocked."), { code: "SQLITE_REPLAY_CONFLICT" });
          }
          if (recordsEqual(model, existing, record)) results.push({ tableName: item.tableName, alreadyApplied: true });
          else {
            await model.update(record, { where, transaction, individualHooks: true });
            results.push({ tableName: item.tableName, updated: true });
          }
        } else {
          throw Object.assign(new Error("Unsupported batch replay operation."), { code: "SQLITE_REPLAY_OPERATION_INVALID" });
        }
      }
      return { operation: "INSERT_BATCH", results };
    });
  }
  const model = Object.values(sequelize.models).find((candidate) =>
    candidate && typeof candidate.getTableName === "function" && modelTableName(candidate) === entry.table_name
  );
  if (!model) throw Object.assign(new Error("No registered Sequelize model matches the journal table."), { code: "SQLITE_REPLAY_MODEL_NOT_FOUND" });

  const payload = entry.payload;
  const wrapped = payload && typeof payload === "object" && payload.__sqliteReplay === true;
  const rawRecord = wrapped ? payload.record : payload;
  const rawExpectedRecord = wrapped ? payload.expectedRecord : null;
  const record = rawRecord && typeof rawRecord === "object" ? normalizeModelRecord(model, rawRecord) : rawRecord;
  const expectedRecord = rawExpectedRecord ? normalizeModelRecord(model, rawExpectedRecord) : null;

  if (entry.operation === "DELETE") {
    const where = replayRecordKey(model, entry.record_key);
    const existing = await model.findOne({ where, paranoid: false });
    if (!existing) return { operation: "DELETE", tableName: entry.table_name, alreadyAbsent: true };
    if (!expectedRecord || !recordsEqual(model, existing, expectedRecord)) {
      throw Object.assign(new Error("Remote row changed since the local delete was recorded; automatic deletion was blocked."), { code: "SQLITE_REPLAY_CONFLICT" });
    }
    await model.destroy({ where, individualHooks: true });
    return { operation: "DELETE", tableName: entry.table_name };
  }

  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw Object.assign(new Error("Journal payload must be a record object."), { code: "SQLITE_REPLAY_PAYLOAD_INVALID" });
  }
  const primary = Object.entries(model.getAttributes()).filter(([, attribute]) => attribute.primaryKey);
  if (!primary.length || primary.some(([name]) => record[name] === undefined || record[name] === null)) {
    throw Object.assign(new Error("Journal payload is missing model primary keys."), { code: "SQLITE_REPLAY_RECORD_KEY_INVALID" });
  }
  const where = Object.fromEntries(primary.map(([name]) => [name, record[name]]));
  const existing = await model.findOne({ where, paranoid: false });
  if (entry.operation === "INSERT") {
    if (existing) {
      if (recordsEqual(model, existing, record)) return { operation: "INSERT", tableName: entry.table_name, alreadyApplied: true };
      throw Object.assign(new Error("A different remote row already uses this primary key; automatic overwrite was blocked."), { code: "SQLITE_REPLAY_CONFLICT" });
    }
    await model.create(record, { hooks: true });
    return { operation: "INSERT", tableName: entry.table_name };
  }

  if (entry.operation === "UPDATE") {
    if (!existing) throw Object.assign(new Error("The remote row no longer exists; automatic update was blocked."), { code: "SQLITE_REPLAY_CONFLICT" });
    if (recordsEqual(model, existing, record)) return { operation: "UPDATE", tableName: entry.table_name, alreadyApplied: true };
    if (!expectedRecord || !recordsEqual(model, existing, expectedRecord)) {
      throw Object.assign(new Error("Remote row changed since the local update was recorded; automatic overwrite was blocked."), { code: "SQLITE_REPLAY_CONFLICT" });
    }
    await model.update(record, { where, individualHooks: true });
    return { operation: "UPDATE", tableName: entry.table_name };
  }

  throw Object.assign(new Error("Unsupported journal operation."), { code: "SQLITE_REPLAY_OPERATION_INVALID" });
}

export function createDatabaseRuntime({definitions=[],manager=new DatabaseConnectionManager(),logger=console,sqliteConnection=null,encryptionKey=null,closeOwnedSqliteConnection=false}={}) {
  if(!Array.isArray(definitions)) throw new TypeError("Database definitions must be an array.");
  registerDefaultDatabaseAdapters(manager,{sqliteConnection,closeOwnedSqliteConnection});
  const failoverExecutor=createDatabaseFailoverExecutor({databaseRuntime:{getAdapter:(id)=>manager.getConnection(id)},logger});
  const backupJournal = sqliteConnection ? createSqliteWriteJournal({ sqlite: sqliteConnection, encryptionKey }) : null;
  const recordMirror = sqliteConnection ? createSqliteRecordMirror({ sqlite: sqliteConnection, encryptionKey }) : null;
  let initialized=false;
  async function initialize() {
    if(initialized) return manager.listConnections();
    const configuredDefinitions = [...definitions];
    // Register the injected existing SQLite connection as a managed backup
    // adapter so failover can retrieve it through the same connection manager.
    if (sqliteConnection && !configuredDefinitions.some(({ id }) => String(id).toLowerCase() === "sqlite")) {
      configuredDefinitions.push({
        id: "sqlite",
        name: "SQLite Backup",
        type: "sqlite",
        role: "backup",
        config: { connection: sqliteConnection },
      });
    }
    for (const definition of configuredDefinitions) manager.addConnection(definition);
    initialized=true;
    const results=await Promise.allSettled(configuredDefinitions.map(({id})=>manager.connect(id)));
    return results.map((result,index)=>result.status==="fulfilled"
      ? result.value
      : {id:configuredDefinitions[index].id,status:"DISCONNECTED",lastErrorCode:result.reason?.code||"DATABASE_STARTUP_FAILED"});
  }
  return Object.freeze({
    async initialize(){return initialize();},
    statuses(){return manager.listConnections();},
    getAdapter(id){return manager.getConnection(id);},
    executeWithFailover(options){return failoverExecutor.execute(options);},
    async executeWriteWithBackup(options = {}) {
      if (!backupJournal) throw Object.assign(new Error("SQLite durable backup journal is unavailable."), { code: "SQLITE_BACKUP_JOURNAL_UNAVAILABLE" });
      if (typeof options.executePrimary !== "function" || typeof options.executeSqliteFallback !== "function") {
        throw new TypeError("Both primary and SQLite fallback write handlers are required.");
      }
      const writeOperation = String(options.writeOperation || "").toUpperCase();
      let expectedRecord = options.expectedRecord || options.mirror?.expectedRecord || null;
      if (!expectedRecord && ["UPDATE", "DELETE"].includes(writeOperation) && recordMirror) {
        try {
          expectedRecord = recordMirror.get({
            tableName: options.tableName,
            recordKey: options.mirror?.recordKey || options.recordKey,
          }) || null;
        } catch {
          // Missing baseline is retained as a replay conflict rather than guessed.
        }
      }
      const journalPayload = expectedRecord
        ? { __sqliteReplay: true, record: options.payload, expectedRecord }
        : options.payload;
      const intent = backupJournal.recordIntent({
        idempotencyKey: options.idempotencyKey,
        primaryDatabase: options.primaryDatabase,
        tableName: options.tableName,
        operation: options.writeOperation,
        recordKey: options.recordKey,
        payload: journalPayload,
      });
      try {
        const result = await failoverExecutor.execute({
          ...options,
          executeSqliteFallback: async (...args) => {
            if (!encryptionKey) throw Object.assign(new Error("Encrypted SQLite fallback requires ENCRYPTION_KEY."), {
              code: "SQLITE_BACKUP_ENCRYPTION_REQUIRED",
            });
            return options.executeSqliteFallback(...args);
          },
        });
        if (typeof options.resolveJournalPayload === "function") {
          backupJournal.updatePayload(options.idempotencyKey, options.resolveJournalPayload(result.data, result.mode));
        }
        const mirrorValue = typeof options.mirror === "function"
          ? options.mirror(result.data, result.mode)
          : options.mirror;
        const mirrors = Array.isArray(mirrorValue) ? mirrorValue : [mirrorValue];
        const mirror = mirrors[0];
        if (result.mode !== "primary") {
          backupJournal.markFailed(options.idempotencyKey, { errorCode: result.fallbackReason || "PRIMARY_UNAVAILABLE" });
          if (!mirror || typeof mirror !== "object") {
            return { ...result, journalId: intent.id, journalStatus: "PENDING", mirrorStatus: "MISSING" };
          }
          try {
            if (!mirrors.length || mirrors.some((item) => !item || typeof item !== "object")) {
              throw Object.assign(new Error("A valid SQLite mirror record list is required."), { code: "SQLITE_MIRROR_PAYLOAD_INVALID" });
            }
            recordMirror.applyAndQueueBatch(mirrors.map((item) => ({
              tableName: item.tableName || options.tableName, record: item.record, recordKey: item.recordKey,
              operation: item.operation || "UPSERT", expectedRecord: item.expectedRecord,
              sourceDatabase: options.primaryDatabase, ownerUserId: item.ownerUserId || options.ownerUserId,
            })));
            return { ...result, journalId: intent.id, journalStatus: "PENDING", mirrorStatus: "APPLIED" };
          } catch (mirrorError) {
            logger?.error?.("database.failover.sqlite.mirror_failed", {
              primaryDatabase: options.primaryDatabase, tableName: options.tableName,
              code: mirrorError?.code || "SQLITE_MIRROR_FAILED",
            });
            return {
              ...result, journalId: intent.id, journalStatus: "PENDING",
              mirrorStatus: "FAILED", mirrorErrorCode: mirrorError?.code || "SQLITE_MIRROR_FAILED",
            };
          }
        }

        if (!mirror || typeof mirror !== "object") {
          backupJournal.markFailed(options.idempotencyKey, { errorCode: "SQLITE_MIRROR_PAYLOAD_MISSING" });
          return { ...result, journalId: intent.id, journalStatus: "PENDING", mirrorStatus: "MISSING" };
        }

        try {
          if (!mirrors.length || mirrors.some((item) => !item || typeof item !== "object" || !item.record)) {
            throw Object.assign(new Error("A valid SQLite mirror record list is required."), { code: "SQLITE_MIRROR_PAYLOAD_INVALID" });
          }
          for (const item of mirrors) {
            if (String(item.operation || "UPSERT").toUpperCase() === "DELETE") {
              recordMirror.remove({ tableName: item.tableName || options.tableName, recordKey: item.recordKey });
            } else {
              recordMirror.upsert({ tableName: item.tableName || options.tableName, record: item.record });
            }
          }
          backupJournal.markApplied(options.idempotencyKey);
          return { ...result, journalId: intent.id, journalStatus: "APPLIED", mirrorStatus: "APPLIED" };
        } catch (mirrorError) {
          backupJournal.markFailed(options.idempotencyKey, { errorCode: mirrorError?.code || "SQLITE_MIRROR_FAILED" });
          return {
            ...result,
            journalId: intent.id,
            journalStatus: "PENDING",
            mirrorStatus: "FAILED",
            mirrorErrorCode: mirrorError?.code || "SQLITE_MIRROR_FAILED",
          };
        }
      } catch (error) {
        backupJournal.markFailed(options.idempotencyKey, { errorCode: error?.code || "DATABASE_WRITE_FAILED" });
        throw error;
      }
    },
    async replayPendingWrites({ executePrimaryWrite = null, limit = 100, maxAttempts = 12 } = {}) {
      if (!backupJournal) throw Object.assign(new Error("SQLite durable backup journal is unavailable."), { code: "SQLITE_BACKUP_JOURNAL_UNAVAILABLE" });
      if (executePrimaryWrite !== null && typeof executePrimaryWrite !== "function") throw new TypeError("executePrimaryWrite must be a function when supplied.");
      const pending = backupJournal.listPending({ limit });
      if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new TypeError("maxAttempts must be a positive integer.");
      let applied = 0, retried = 0, conflicts = 0, dead = 0;
      for (const entry of pending) {
        let adapter;
        try {
          adapter = manager.getConnection(entry.primary_database);
        } catch (error) {
          if (isTransientDatabaseFailure(error)) {
            // An offline primary is not a failed replay attempt; keep the durable
            // entry untouched so a later reconnect can replay it.
            retried += 1;
          } else {
            backupJournal.markFailed(entry.idempotency_key, {
              errorCode: error?.code || "DATABASE_UNAVAILABLE", status: "CONFLICT",
            });
            conflicts += 1;
          }
          continue;
        }
        try {
          const replayEntry = {
            ...entry,
            idempotencyKey: entry.idempotency_key,
            primaryDatabase: entry.primary_database,
            tableName: entry.table_name,
            operation: entry.operation,
            recordKey: entry.record_key,
            payload: entry.payload,
          };
          if (executePrimaryWrite) await executePrimaryWrite(adapter, replayEntry);
          else await replayWithRegisteredModel(manager, replayEntry);
          backupJournal.markApplied(entry.idempotency_key);
          applied += 1;
        } catch (error) {
          const transient = isTransientDatabaseFailure(error);
          backupJournal.markFailed(entry.idempotency_key, {
            errorCode: error?.code || error?.name || "DATABASE_REPLAY_FAILED",
            status: transient ? (entry.attempts + 1 >= maxAttempts ? "DEAD" : "PENDING") : "CONFLICT",
          });
          if (transient) {
            if (entry.attempts + 1 >= maxAttempts) dead += 1;
            else retried += 1;
          } else conflicts += 1;
        }
      }
      return { selected: pending.length, applied, retried, conflicts, dead, remaining: backupJournal.getPendingCount() };
    },
    mirrorRecord(input) {
      if (!recordMirror) throw Object.assign(new Error("SQLite record mirror is unavailable."), { code: "SQLITE_RECORD_MIRROR_UNAVAILABLE" });
      return input?.operation === "DELETE"
        ? recordMirror.remove({ tableName: input.tableName, recordKey: input.recordKey })
        : recordMirror.upsert({ tableName: input?.tableName, record: input?.record });
    },
    getRecordMirror(){return recordMirror;},
    getBackupJournal(){return backupJournal;},
    getSequelize(id){return manager.getSequelize(id);},
    getConfiguredSequelize(id){
      const adapter = manager.getConfiguredConnection(id);
      if (typeof adapter.getSequelize !== "function") throw Object.assign(new Error("This database adapter does not expose a Sequelize instance."), { code: "DATABASE_ADAPTER_CONTRACT_INVALID", databaseId: id });
      return adapter.getSequelize();
    },
    async check(id){return manager.testConnection(id);},
    async close(){return manager.closeAll();}
  });
}
