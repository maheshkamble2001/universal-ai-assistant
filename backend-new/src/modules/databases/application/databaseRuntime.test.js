import Database from "better-sqlite3";
import test from "node:test";
import assert from "node:assert/strict";
import {createDatabaseRuntime} from "./databaseRuntime.js";
import {DatabaseConnectionManager} from "./connectionManager.js";

test("database connections initialize independently and in parallel",async()=>{
  const manager=new DatabaseConnectionManager();let active=0,maxActive=0;
  manager.registerAdapter("postgres",config=>({
    async connect(){active++;maxActive=Math.max(maxActive,active);await new Promise(r=>setTimeout(r,config.delay||10));active--;if(config.fail)throw Object.assign(new Error("offline"),{code:"ECONNREFUSED"});},
    async close(){}
  }));
  const runtime=createDatabaseRuntime({manager,definitions:[
    {id:"neon",name:"Neon",type:"postgres",config:{delay:30,fail:true}},
    {id:"prisma",name:"Prisma PostgreSQL",type:"postgres",config:{delay:30}},
    {id:"supabase",name:"Supabase",type:"postgres",config:{delay:30}}
  ]});
  const result=await runtime.initialize();
  assert.equal(maxActive,3);
  assert.deepEqual(result.map(x=>x.status),["DISCONNECTED","CONNECTED","CONNECTED"]);
  assert.equal(runtime.statuses().length,3);
  assert.throws(()=>runtime.getAdapter("neon"),{code:"DATABASE_UNAVAILABLE"});
  assert.equal(typeof runtime.getAdapter("prisma").connect,"function");
  await runtime.close();
});

test("empty database configuration is a valid offline-safe state",async()=>{
  const manager=new DatabaseConnectionManager();
  const runtime=createDatabaseRuntime({manager,definitions:[]});
  assert.deepEqual(await runtime.initialize(),[]);
  assert.deepEqual(runtime.statuses(),[]);
});


test("journaled writes persist intent before primary execution and acknowledge success", async () => {
  const manager = new DatabaseConnectionManager();
  let primaryWriteCalled = false;
  manager.registerAdapter("postgres", () => ({
    async connect() {},
    async close() {},
  }));
  const sqlite = new Database(":memory:");
  const runtime = createDatabaseRuntime({
    manager,
    sqliteConnection: sqlite,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    const result = await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase",
      operation: "insert-message",
      writeOperation: "INSERT",
      tableName: "messages",
      recordKey: "message-1",
      idempotencyKey: "api-request-1",
      payload: { id: "message-1", content: "hello" },
      async executePrimary() {
        primaryWriteCalled = true;
        assert.equal(runtime.getBackupJournal().getPendingCount(), 1);
        return { id: "message-1" };
      },
      async executeSqliteFallback() {
        throw new Error("fallback should not run");
      },
    });
    assert.equal(primaryWriteCalled, true);
    assert.equal(result.mode, "primary");
    assert.equal(result.journalStatus, "APPLIED");
    assert.equal(runtime.getBackupJournal().getPendingCount(), 0);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});
