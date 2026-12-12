import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { Sequelize, DataTypes } from "sequelize";
import { installSqliteModelMirror } from "./sqliteModelMirror.js";

test("mirrors new model rows and queues conflicting changes without overwriting local data", async () => {
  const sqlite = new Database(":memory:");
  const sequelize = new Sequelize("postgres://schema:only@127.0.0.1/schema", { dialect: "postgres", logging: false });
  try {
    sqlite.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL)");
    const User = sequelize.define("UserMirrorTest", {
      id: { type: DataTypes.INTEGER, primaryKey: true },
      name: { type: DataTypes.TEXT, allowNull: false },
    }, { tableName: "users", timestamps: false });
    const result = installSqliteModelMirror({ sqliteConnection: sqlite, sequelizeConnections: [{ id: "neon", sequelize }], logger: { info() {} } });
    assert.equal(result.hookedModels, 1);
    await User.runHooks("afterCreate", { id: 1, name: "Original" }, {});
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 1, name: "Original" });
    assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM sqlite_backup_sync_queue").get().count, 1);
    await User.runHooks("afterUpdate", { id: 1, name: "Changed remotely" }, {});
    assert.deepEqual(sqlite.prepare("SELECT id, name FROM users").get(), { id: 1, name: "Original" });
    const event = sqlite.prepare("SELECT sync_status, row_json FROM sqlite_backup_sync_queue ORDER BY created_at DESC, rowid DESC LIMIT 1").get();
    assert.equal(event.sync_status, "CONFLICT");
    assert.equal(JSON.parse(event.row_json).name, "Changed remotely");
  } finally {
    await sequelize.close();
    sqlite.close();
  }
});
