import Database from "better-sqlite3";
import test from "node:test";
import assert from "node:assert/strict";
import {createDatabaseRuntime} from "./databaseRuntime.js";
import { Sequelize, DataTypes } from "sequelize";
import { createSqlitePayloadCipher } from "../../../database/createSqlitePayloadCipher.js";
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
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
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
      mirror: { operation: "INSERT", record: { id: "message-1", content: "hello" } },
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
    assert.equal(result.mirrorStatus, "APPLIED");
    assert.deepEqual(sqlite.prepare("SELECT * FROM messages WHERE id = ?").get("message-1"), {
      id: "message-1", content: "hello",
    });
    assert.equal(runtime.getBackupJournal().getPendingCount(), 0);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});


test("keeps a successful primary write pending when mirror data is missing", async () => {
  const manager = new DatabaseConnectionManager();
  manager.registerAdapter("postgres", () => ({ async connect() {}, async close() {} }));
  const sqlite = new Database(":memory:");
  const encryptionKey = Buffer.alloc(32, 14);
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite, encryptionKey,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    const result = await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "insert-message", writeOperation: "INSERT",
      tableName: "messages", recordKey: "message-2", idempotencyKey: "api-request-2",
      payload: { id: "message-2", content: "hello" },
      async executePrimary() { return { id: "message-2" }; },
      async executeSqliteFallback() { throw new Error("fallback should not run"); },
    });
    assert.equal(result.mode, "primary");
    assert.equal(result.journalStatus, "PENDING");
    assert.equal(result.mirrorStatus, "MISSING");
    assert.equal(runtime.getBackupJournal().getPendingCount(), 1);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});

test("keeps journal pending when SQLite mirror fails after primary success", async () => {
  const manager = new DatabaseConnectionManager();
  manager.registerAdapter("postgres", () => ({ async connect() {}, async close() {} }));
  const sqlite = new Database(":memory:");
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    const result = await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "insert-message", writeOperation: "INSERT",
      tableName: "missing_messages", recordKey: "message-3", idempotencyKey: "api-request-3",
      payload: { id: "message-3", content: "hello" },
      mirror: { operation: "INSERT", record: { id: "message-3", content: "hello" } },
      async executePrimary() { return { id: "message-3" }; },
      async executeSqliteFallback() { throw new Error("fallback should not run"); },
    });
    assert.equal(result.mode, "primary");
    assert.equal(result.journalStatus, "PENDING");
    assert.equal(result.mirrorStatus, "FAILED");
    assert.equal(result.mirrorErrorCode, "SQLITE_MIRROR_TABLE_MISSING");
    assert.equal(runtime.getBackupJournal().getPendingCount(), 1);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});


test("writes through SQLite fallback and preserves a pending replay journal entry", async () => {
  const manager = new DatabaseConnectionManager();
  manager.registerAdapter("postgres", () => ({
    async connect() { throw Object.assign(new Error("database offline"), { code: "ECONNREFUSED" }); },
    async close() {},
  }));
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
  const encryptionKey = Buffer.alloc(32, 14);
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite, encryptionKey,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    const result = await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "create-message", writeOperation: "INSERT",
      tableName: "messages", recordKey: "fallback-1", idempotencyKey: "fallback-request-1",
      payload: { id: "fallback-1", content: "saved locally" }, ownerUserId: 9,
      mirror: { operation: "INSERT", record: { id: "fallback-1", content: "saved locally" }, ownerUserId: 9 },
      async executePrimary() { throw new Error("primary callback must not run"); },
      async executeSqliteFallback() { return { id: "fallback-1" }; },
    });
    assert.equal(result.mode, "fallback");
    assert.equal(result.journalStatus, "PENDING");
    assert.equal(result.mirrorStatus, "APPLIED");
    assert.deepEqual(sqlite.prepare("SELECT * FROM messages WHERE id = ?").get("fallback-1"),
      { id: "fallback-1", content: "saved locally" });
    assert.equal(runtime.getBackupJournal().getPendingCount(), 1);
    const queued = sqlite.prepare("SELECT owner_user_id, sync_status, row_json FROM app_backup_sync_queue").get();
    assert.equal(queued.owner_user_id, 9);
    assert.equal(queued.sync_status, "PENDING");
    assert.equal(createSqlitePayloadCipher({ encryptionKey }).isEncrypted(queued.row_json), true);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});

test("replays pending SQLite fallback writes when the primary database reconnects", async () => {
  const manager = new DatabaseConnectionManager();
  let offline = true;
  const remoteWrites = [];
  manager.registerAdapter("postgres", () => ({
    async connect() {
      if (offline) throw Object.assign(new Error("database offline"), { code: "ECONNREFUSED" });
    },
    async close() {},
  }));
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
  const encryptionKey = Buffer.alloc(32, 15);
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite, encryptionKey,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "create-message", writeOperation: "INSERT",
      tableName: "messages", recordKey: "fallback-2", idempotencyKey: "fallback-request-2",
      payload: { id: "fallback-2", content: "replay me" }, ownerUserId: 10,
      mirror: { operation: "INSERT", record: { id: "fallback-2", content: "replay me" }, ownerUserId: 10 },
      async executePrimary() { throw new Error("primary callback must not run"); },
      async executeSqliteFallback() { return { id: "fallback-2" }; },
    });
    offline = false;
    await manager.connect("supabase");
    const replay = await runtime.replayPendingWrites({
      async executePrimaryWrite(adapter, entry) {
        assert.equal(adapter, runtime.getAdapter("supabase"));
        remoteWrites.push({ key: entry.idempotencyKey, payload: entry.payload });
      },
    });
    assert.deepEqual(replay, { selected: 1, applied: 1, retried: 0, conflicts: 0, dead: 0, remaining: 0 });
    assert.equal(remoteWrites.length, 1);
    assert.equal(remoteWrites[0].key, "fallback-request-2");
    assert.equal(runtime.getBackupJournal().getPendingCount(), 0);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});


test("replays journal entries automatically through the registered Sequelize table model", async () => {
  const manager = new DatabaseConnectionManager();
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  const Message = sequelize.define("JournalReplayMessage", {
    id: { type: DataTypes.STRING, primaryKey: true },
    content: DataTypes.TEXT,
  }, { tableName: "messages", timestamps: false });
  const replayed = [];
  Message.findOne = async () => null;
  Message.create = async (record) => { replayed.push(record); };
  let offline = true;
  manager.registerAdapter("postgres", () => ({
    async connect() {
      if (offline) throw Object.assign(new Error("database offline"), { code: "ECONNREFUSED" });
    },
    async close() {},
    getSequelize() { return sequelize; },
  }));
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "create-message", writeOperation: "INSERT",
      tableName: "messages", recordKey: "fallback-3", idempotencyKey: "fallback-request-3",
      payload: { id: "fallback-3", content: "automatic replay" }, ownerUserId: 12,
      mirror: { operation: "INSERT", record: { id: "fallback-3", content: "automatic replay" }, ownerUserId: 12 },
      async executePrimary() { throw new Error("primary callback must not run"); },
      async executeSqliteFallback() { return { id: "fallback-3" }; },
    });
    offline = false;
    await manager.connect("supabase");
    const replay = await runtime.replayPendingWrites();
    assert.equal(replay.applied, 1);
    assert.deepEqual(replayed, [{ id: "fallback-3", content: "automatic replay" }]);
  } finally {
    await runtime.close();
    await sequelize.close();
    sqlite.close();
  }
});


test("does not overwrite a remote row changed since a local fallback update", async () => {
  const manager = new DatabaseConnectionManager();
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  const Message = sequelize.define("JournalReplayConflictMessage", {
    id: { type: DataTypes.STRING, primaryKey: true },
    content: DataTypes.TEXT,
  }, { tableName: "messages", timestamps: false });
  Message.findOne = async () => ({ id: "m-1", content: "changed remotely" });
  let updateCalled = false;
  Message.update = async () => { updateCalled = true; };
  let offline = true;
  manager.registerAdapter("postgres", () => ({
    async connect() {
      if (offline) throw Object.assign(new Error("database offline"), { code: "ECONNREFUSED" });
    },
    async close() {},
    getSequelize() { return sequelize; },
  }));
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
  sqlite.prepare("INSERT INTO messages (id, content) VALUES ('m-1', 'before')").run();
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "update-message", writeOperation: "UPDATE",
      tableName: "messages", recordKey: "m-1", idempotencyKey: "fallback-update-conflict",
      payload: { id: "m-1", content: "local update" }, ownerUserId: 6,
      mirror: { operation: "UPDATE", record: { id: "m-1", content: "local update" }, ownerUserId: 6 },
      async executePrimary() { throw new Error("primary callback must not run"); },
      async executeSqliteFallback() { return { id: "m-1" }; },
    });
    offline = false;
    await manager.connect("supabase");
    const replay = await runtime.replayPendingWrites();
    assert.equal(replay.conflicts, 1);
    assert.equal(updateCalled, false);
    assert.equal(runtime.getBackupJournal().get("fallback-update-conflict").status, "CONFLICT");
  } finally {
    await runtime.close();
    await sequelize.close();
    sqlite.close();
  }
});


test("resolves a result-dependent mirror record after the primary write", async () => {
  const manager = new DatabaseConnectionManager();
  manager.registerAdapter("postgres", () => ({ async connect() {}, async close() {} }));
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  try {
    await runtime.initialize();
    let mirrorInput;
    const result = await runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "insert-message", writeOperation: "INSERT",
      tableName: "messages", recordKey: "dynamic-1", idempotencyKey: "dynamic-mirror-1",
      payload: { content: "from returned row" },
      async executePrimary() { return { id: "dynamic-1", content: "from returned row" }; },
      async executeSqliteFallback() { throw new Error("fallback should not run"); },
      mirror: (data, mode) => {
        mirrorInput = { data, mode };
        return { operation: "INSERT", record: data };
      },
    });
    assert.equal(result.journalStatus, "APPLIED");
    assert.deepEqual(mirrorInput, { data: { id: "dynamic-1", content: "from returned row" }, mode: "primary" });
    assert.deepEqual(sqlite.prepare("SELECT * FROM messages WHERE id = 'dynamic-1'").get(), {
      id: "dynamic-1", content: "from returned row",
    });
  } finally {
    await runtime.close();
    sqlite.close();
  }
});


test("refuses an unencrypted SQLite fallback before writing local data", async () => {
  const manager = new DatabaseConnectionManager();
  manager.registerAdapter("postgres", () => ({
    async connect() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
    async close() {},
  }));
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE messages (id TEXT PRIMARY KEY, content TEXT)");
  const runtime = createDatabaseRuntime({
    manager, sqliteConnection: sqlite,
    definitions: [{ id: "supabase", name: "Supabase", type: "postgres" }],
  });
  let fallbackCalled = false;
  try {
    await runtime.initialize();
    await assert.rejects(runtime.executeWriteWithBackup({
      primaryDatabase: "supabase", operation: "insert-message", writeOperation: "INSERT",
      tableName: "messages", recordKey: "no-key", idempotencyKey: "no-key-request",
      payload: { id: "no-key", content: "must not persist" },
      mirror: { operation: "INSERT", record: { id: "no-key", content: "must not persist" }, ownerUserId: 2 },
      async executePrimary() { throw Object.assign(new Error("offline"), { code: "ECONNREFUSED" }); },
      async executeSqliteFallback() { fallbackCalled = true; return { id: "no-key" }; },
    }), (error) => error.code === "DATABASE_FAILOVER_OPERATION_FAILED" && error.backupErrorCode === "SQLITE_BACKUP_ENCRYPTION_REQUIRED");
    assert.equal(fallbackCalled, false);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM messages").get().count, 0);
  } finally {
    await runtime.close();
    sqlite.close();
  }
});
