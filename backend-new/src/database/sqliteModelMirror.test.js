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
