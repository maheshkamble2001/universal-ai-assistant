import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { Sequelize, DataTypes } from "sequelize";
import { installSqliteModelMirror } from "./sqliteModelMirror.js";
import { createSqlitePayloadCipher } from "./createSqlitePayloadCipher.js";
const testEncryptionKey = Buffer.alloc(32, 7);

async function setup() {
  const sqlite = new Database(":memory:");
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  sqlite.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL)");
  const User = sequelize.define("UserMirrorTest", {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    name: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "users", timestamps: false });
  const result = installSqliteModelMirror({
    sqliteConnection: sqlite,
    sequelizeConnections: [{ id: "neon", sequelize }],
    logger: { info() {} },
    encryptionKey: testEncryptionKey,
  });
  return { sqlite, sequelize, User, result };
}

test("mirrors new rows and updates rows previously mirrored from the primary database", async () => {
  const { sqlite, sequelize, User, result } = await setup();
  try {
    assert.equal(result.hookedModels, 1);
    await User.runHooks("afterCreate", { id: 1, name: "Original" }, {});
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 1, name: "Original" });
    await User.runHooks("afterUpdate", { id: 1, name: "Changed remotely" }, {});
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 1, name: "Changed remotely" });
    const events = sqlite.prepare("SELECT sync_status, owner_user_id, device_id, row_json FROM app_backup_sync_queue ORDER BY rowid").all();
    assert.equal(events.length, 2);
    assert.ok(events.every((event) => event.sync_status === "PENDING"));
    assert.ok(events.every((event) => event.owner_user_id === 1));
    assert.ok(events.every((event) => event.device_id === events[0].device_id));
    const cipher = createSqlitePayloadCipher({ encryptionKey: testEncryptionKey });
    assert.equal(cipher.isEncrypted(events[1].row_json), true);
    assert.equal(JSON.parse(cipher.decrypt(events[1].row_json)).name, "Changed remotely");
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});

test("preserves pre-existing local rows and queues remote changes as conflicts", async () => {
  const { sqlite, sequelize, User } = await setup();
  try {
    sqlite.prepare("INSERT INTO users (id, name) VALUES (?, ?)").run(1, "Local original");
    await User.runHooks("afterCreate", { id: 1, name: "Remote value" }, {});
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 1, name: "Local original" });
    const event = sqlite.prepare("SELECT sync_status, row_json FROM app_backup_sync_queue").get();
    assert.equal(event.sync_status, "CONFLICT");
    const cipher = createSqlitePayloadCipher({ encryptionKey: testEncryptionKey });
    assert.equal(cipher.isEncrypted(event.row_json), true);
    assert.equal(JSON.parse(cipher.decrypt(event.row_json)).name, "Remote value");
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});


test("bootstraps existing primary rows into SQLite in batches and does not duplicate events on rerun", async () => {
  const { sqlite, sequelize, User, result } = await setup();
  try {
    const sourceRows = [
      { id: 11, name: "Existing A" },
      { id: 12, name: "Existing B" },
      { id: 13, name: "Existing C" },
    ];
    User.findAll = async ({ limit, offset }) => sourceRows.slice(offset, offset + limit);
    const first = await result.bootstrapExistingRows({ batchSize: 2 });
    assert.equal(first.scanned, 3);
    assert.equal(first.mirrored, 3);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM users").get().count, 3);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM app_backup_sync_queue").get().count, 3);
    const second = await result.bootstrapExistingRows({ batchSize: 2 });
    assert.equal(second.scanned, 0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM app_backup_sync_queue").get().count, 3);
    const queued = sqlite.prepare("SELECT row_json FROM app_backup_sync_queue ORDER BY event_id").all();
    const cipher = createSqlitePayloadCipher({ encryptionKey: testEncryptionKey });
    assert.ok(queued.every((row) => cipher.isEncrypted(row.row_json)));
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});

test("excludes central sync infrastructure models from hooks and initial snapshot", async () => {
  const sqlite = new Database(":memory:");
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  sqlite.exec("CREATE TABLE app_sqlite_sync_events (id INTEGER PRIMARY KEY, user_id INTEGER, payload TEXT)");
  const SyncEvent = sequelize.define("SyncEventMirrorTest", {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    user_id: DataTypes.INTEGER,
    payload: DataTypes.TEXT,
  }, { tableName: "app_sqlite_sync_events", timestamps: false });
  let reads = 0;
  SyncEvent.findAll = async () => { reads += 1; return [{ id: 1, user_id: 5, payload: "do not mirror" }]; };
  const result = installSqliteModelMirror({
    sqliteConnection: sqlite, sequelizeConnections: [{ id: "supabase", sequelize }],
    encryptionKey: testEncryptionKey, logger: { info() {} },
  });
  try {
    assert.equal(result.hookedModels, 0);
    const snapshot = await result.bootstrapExistingRows();
    assert.equal(snapshot.scanned, 0);
    assert.equal(reads, 0);
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM app_sqlite_sync_events").get().count, 0);
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});


test("retries a failed initial snapshot table without rescanning completed tables", async () => {
  const { sqlite, sequelize, User, result } = await setup();
  try {
    let attempts = 0;
    User.findAll = async () => {
      attempts += 1;
      if (attempts === 1) throw Object.assign(new Error("database temporarily unavailable"), { code: "DB_OFFLINE" });
      return [{ id: 31, name: "Recovered row" }];
    };
    const first = await result.bootstrapExistingRows({ batchSize: 10 });
    assert.equal(first.failedModels, 1);
    const second = await result.bootstrapExistingRows({ batchSize: 10 });
    assert.equal(second.failedModels, 0);
    assert.equal(attempts, 2);
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 31, name: "Recovered row" });
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});


test("attaches hooks and snapshots a database that reconnects after startup", async () => {
  const sqlite = new Database(":memory:");
  sqlite.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL)");
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  const User = sequelize.define("ReconnectMirrorUser", {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    name: { type: DataTypes.TEXT, allowNull: false },
  }, { tableName: "users", timestamps: false });
  User.findAll = async () => [{ id: 44, name: "Back online" }];
  let connected = false;
  const result = installSqliteModelMirror({
    sqliteConnection: sqlite,
    sequelizeConnections: [],
    getSequelizeConnections: () => connected ? [{ id: "neon", sequelize }] : [],
    encryptionKey: testEncryptionKey,
    logger: { info() {} },
  });
  try {
    const offline = await result.bootstrapExistingRows();
    assert.equal(offline.availableDatabases, 0);
    assert.equal(result.hookedModels, 0);
    connected = true;
    const online = await result.bootstrapExistingRows();
    assert.equal(online.availableDatabases, 1);
    assert.equal(result.hookedModels, 1);
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 44, name: "Back online" });
    await User.runHooks("afterCreate", { id: 45, name: "Hook attached" }, {});
    assert.equal(sqlite.prepare("SELECT name FROM users WHERE id = 45").get().name, "Hook attached");
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});


test("records an encrypted pre-delete baseline while preserving the local row for reconciliation", async () => {
  const { sqlite, sequelize, User } = await setup();
  try {
    await User.runHooks("afterCreate", { id: 51, name: "Before delete" }, {});
    await User.runHooks("afterDestroy", { id: 51, name: "Before delete" }, {});
    const events = sqlite.prepare("SELECT operation, row_json FROM app_backup_sync_queue ORDER BY rowid").all();
    assert.equal(events.length, 2);
    assert.equal(events[1].operation, "DELETE");
    const cipher = createSqlitePayloadCipher({ encryptionKey: testEncryptionKey });
    assert.equal(cipher.isEncrypted(events[1].row_json), true);
    assert.deepEqual(JSON.parse(cipher.decrypt(events[1].row_json)), { id: 51, name: "Before delete" });
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users WHERE id = 51").get(), { id: 51, name: "Before delete" });
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});
