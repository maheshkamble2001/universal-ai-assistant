import {DatabaseConnectionManager} from "./connectionManager.js";
import {registerDefaultDatabaseAdapters} from "../infrastructure/adapters/adapterRegistry.js";

/**
 * Application-level lifecycle for the single Supabase application database.
 * Credentials remain inside adapter closures and are never returned by status APIs.
 */
export function createDatabaseRuntime({definitions=[],manager=new DatabaseConnectionManager(),logger=console,sqliteConnection=null}={}) {
  if(!Array.isArray(definitions)) throw new TypeError("Database definitions must be an array.");
  registerDefaultDatabaseAdapters(manager,{sqliteConnection});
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
  const resolveApplicationDatabase = (id) => {
    const key = String(id || "").trim().toLowerCase();
    // Compatibility aliases keep existing modules operational while all
    // application data is consolidated into the single Supabase database.
    if (key === "neon" || key === "prisma") return "supabase";
    return key;
  };
  return Object.freeze({
    async initialize(){return initialize();},
    statuses(){return manager.listConnections();},
    getAdapter(id){return manager.getConnection(resolveApplicationDatabase(id));},
    getConnection(id){return manager.getConnection(resolveApplicationDatabase(id));},
    getSequelize(id){return manager.getSequelize(resolveApplicationDatabase(id));},
    async check(id){return manager.testConnection(resolveApplicationDatabase(id));},
    async close(){return manager.closeAll();}
  });
}
