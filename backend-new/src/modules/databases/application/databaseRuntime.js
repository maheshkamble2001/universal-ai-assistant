import {createSqliteWriteJournal} from "../backup/createSqliteWriteJournal.js";
import {createSqliteRecordMirror} from "../backup/createSqliteRecordMirror.js";
import {DatabaseConnectionManager} from "./connectionManager.js";
import {registerDefaultDatabaseAdapters} from "../infrastructure/adapters/adapterRegistry.js";
import {createDatabaseFailoverExecutor,isTransientDatabaseFailure} from "./createDatabaseFailoverExecutor.js";

export function createDatabaseRuntime({definitions=[],manager=new DatabaseConnectionManager(),logger=console,sqliteConnection=null,encryptionKey=null,closeOwnedSqliteConnection=false}={}) {
  if(!Array.isArray(definitions)) throw new TypeError("Database definitions must be an array.");
  registerDefaultDatabaseAdapters(manager,{sqliteConnection,closeOwnedSqliteConnection});
  const failoverExecutor=createDatabaseFailoverExecutor({databaseRuntime:{getAdapter:(id)=>manager.getConnection(id)},logger});
  const backupJournal = sqliteConnection ? createSqliteWriteJournal({ sqlite: sqliteConnection, encryptionKey }) : null;
  const recordMirror = sqliteConnection ? createSqliteRecordMirror({ sqlite: sqliteConnection }) : null;
  let initialized=false;
  async function initialize() {
    if(initialized) return manager.listConnections();
    for(const definition of definitions) manager.addConnection(definition);
    initialized=true;
    const results=await Promise.allSettled(definitions.map(({id})=>manager.connect(id)));
    return results.map((result,index)=>result.status==="fulfilled"
      ? result.value
      : {id:definitions[index].id,status:"DISCONNECTED",lastErrorCode:result.reason?.code||"DATABASE_STARTUP_FAILED"});
  }
  return Object.freeze({
    async initialize(){return initialize();},
    statuses(){return manager.listConnections();},
    getAdapter(id){return manager.getConnection(id);},
    executeWithFailover(options){return failoverExecutor.execute(options);},
    async executeWriteWithBackup(options = {}) {
      if (!backupJournal) throw Object.assign(new Error("SQLite durable backup journal is unavailable."), { code: "SQLITE_BACKUP_JOURNAL_UNAVAILABLE" });
      const intent = backupJournal.recordIntent({
        idempotencyKey: options.idempotencyKey,
        primaryDatabase: options.primaryDatabase,
        tableName: options.tableName,
        operation: options.writeOperation,
        recordKey: options.recordKey,
        payload: options.payload,
      });
      try {
        const result = await failoverExecutor.execute(options);
        if (result.mode !== "primary") {
          backupJournal.markFailed(options.idempotencyKey, { errorCode: result.fallbackReason || "PRIMARY_UNAVAILABLE" });
          const mirror = options.mirror;
          if (!mirror || typeof mirror !== "object") {
            return { ...result, journalId: intent.id, journalStatus: "PENDING", mirrorStatus: "MISSING" };
          }
          try {
            const mirrorOperation = String(mirror.operation || options.writeOperation || "").toUpperCase();
            if (mirrorOperation === "DELETE") {
              recordMirror.remove({ tableName: options.tableName, recordKey: mirror.recordKey || options.recordKey });
            } else if (["INSERT", "UPDATE", "UPSERT"].includes(mirrorOperation)) {
              recordMirror.upsert({ tableName: options.tableName, record: mirror.record });
            } else {
              throw Object.assign(new Error("A valid SQLite mirror operation and record are required."), {
                code: "SQLITE_MIRROR_PAYLOAD_INVALID",
              });
            }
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

        const mirror = options.mirror;
        if (!mirror || typeof mirror !== "object") {
          backupJournal.markFailed(options.idempotencyKey, { errorCode: "SQLITE_MIRROR_PAYLOAD_MISSING" });
          return { ...result, journalId: intent.id, journalStatus: "PENDING", mirrorStatus: "MISSING" };
        }

        try {
          const mirrorOperation = String(mirror.operation || options.writeOperation || "").toUpperCase();
          if (mirrorOperation === "DELETE") {
            recordMirror.remove({ tableName: options.tableName, recordKey: mirror.recordKey || options.recordKey });
          } else if (mirrorOperation === "INSERT" || mirrorOperation === "UPDATE") {
            recordMirror.upsert({ tableName: options.tableName, record: mirror.record });
          } else {
            throw Object.assign(new Error("A valid SQLite mirror operation and record are required."), {
              code: "SQLITE_MIRROR_PAYLOAD_INVALID",
            });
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
    async replayPendingWrites({ executePrimaryWrite, limit = 100, maxAttempts = 12 } = {}) {
      if (!backupJournal) throw Object.assign(new Error("SQLite durable backup journal is unavailable."), { code: "SQLITE_BACKUP_JOURNAL_UNAVAILABLE" });
      if (typeof executePrimaryWrite !== "function") throw new TypeError("executePrimaryWrite callback is required for safe journal replay.");
      const pending = backupJournal.listPending({ limit });
      if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new TypeError("maxAttempts must be a positive integer.");
      let applied = 0, retried = 0, conflicts = 0, dead = 0;
      for (const entry of pending) {
        let adapter;
        try {
          adapter = manager.getConnection(entry.primary_database);
        } catch (error) {
          backupJournal.markFailed(entry.idempotency_key, {
            errorCode: error?.code || "DATABASE_UNAVAILABLE",
            status: isTransientDatabaseFailure(error)
              ? (entry.attempts + 1 >= maxAttempts ? "DEAD" : "PENDING")
              : "CONFLICT",
          });
          if (isTransientDatabaseFailure(error)) {
            if (entry.attempts + 1 >= maxAttempts) dead += 1;
            else retried += 1;
          } else conflicts += 1;
          continue;
        }
        try {
          await executePrimaryWrite(adapter, {
            ...entry,
            idempotencyKey: entry.idempotency_key,
            primaryDatabase: entry.primary_database,
            tableName: entry.table_name,
            operation: entry.operation,
            recordKey: entry.record_key,
            payload: entry.payload,
          });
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
    async check(id){return manager.testConnection(id);},
    async close(){return manager.closeAll();}
  });
}
