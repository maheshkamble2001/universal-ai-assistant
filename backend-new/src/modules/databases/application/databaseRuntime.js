import {createSqliteWriteJournal} from "../backup/createSqliteWriteJournal.js";
import {DatabaseConnectionManager} from "./connectionManager.js";
import {registerDefaultDatabaseAdapters} from "../infrastructure/adapters/adapterRegistry.js";
import {createDatabaseFailoverExecutor} from "./createDatabaseFailoverExecutor.js";

/**
 * Application-level lifecycle for independently configured SQL databases.
 * Credentials remain inside adapter closures and are never returned by status APIs.
 */
export function createDatabaseRuntime({definitions=[],manager=new DatabaseConnectionManager(),logger=console,sqliteConnection=null,closeOwnedSqliteConnection=false}={}) {
  if(!Array.isArray(definitions)) throw new TypeError("Database definitions must be an array.");
  registerDefaultDatabaseAdapters(manager,{sqliteConnection,closeOwnedSqliteConnection});
  const failoverExecutor=createDatabaseFailoverExecutor({databaseRuntime:{getAdapter:(id)=>manager.getConnection(id)},logger});
  const backupJournal = sqliteConnection ? createSqliteWriteJournal({ sqlite: sqliteConnection }) : null;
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
      if (!backupJournal) {
        throw Object.assign(new Error("SQLite durable backup journal is unavailable."), { code: "SQLITE_BACKUP_JOURNAL_UNAVAILABLE" });
      }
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
        if (result.mode === "primary") backupJournal.markApplied(options.idempotencyKey);
        else backupJournal.markFailed(options.idempotencyKey, { errorCode: result.fallbackReason || "PRIMARY_UNAVAILABLE" });
        return { ...result, journalId: intent.id, journalStatus: result.mode === "primary" ? "APPLIED" : "PENDING" };
      } catch (error) {
        backupJournal.markFailed(options.idempotencyKey, { errorCode: error?.code || "DATABASE_WRITE_FAILED" });
        throw error;
      }
    },
    getBackupJournal(){return backupJournal;},
    getSequelize(id){return manager.getSequelize(id);},
    async check(id){return manager.testConnection(id);},
    async close(){return manager.closeAll();}
  });
}
