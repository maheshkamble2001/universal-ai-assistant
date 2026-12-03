import test from "node:test";
import assert from "node:assert/strict";
import { createSequelizeAdapter } from "./sequelizeAdapterFactory.js";
import { createSqliteAdapter } from "./sqliteAdapter.js";
import { DatabaseConnectionManager } from "../../application/connectionManager.js";
import { registerDefaultDatabaseAdapters } from "./adapterRegistry.js";

class FakeSequelize {
  static instances = [];
  constructor(...args) {
    this.args = args;
    this.authenticated = false;
    this.closed = false;
    FakeSequelize.instances.push(this);
  }
  async authenticate() { this.authenticated = true; }
  async query() { return [[{ health_check: 1 }], {}]; }
  async close() { this.closed = true; }
}

test("remote SQL adapter creates a lazy pooled Sequelize connection", async () => {
  FakeSequelize.instances = [];
  const factory = createSequelizeAdapter({
    dialect: "mysql", adapterName: "mysql", SequelizeClass: FakeSequelize,
  });
  const adapter = factory({
    host: "127.0.0.1", port: 3306, database: "app",
    username: "app_user", password: "not-logged", pool: { max: 500 },
  });

  assert.equal(FakeSequelize.instances.length, 0);
  await adapter.connect();
  assert.equal(FakeSequelize.instances.length, 1);
  assert.equal(FakeSequelize.instances[0].args[3].pool.max, 20);
  assert.equal(FakeSequelize.instances[0].authenticated, true);
  assert.equal((await adapter.healthCheck()).status, "CONNECTED");
  await adapter.close();
  assert.equal(FakeSequelize.instances[0].closed, true);
});

test("remote SQL adapter rejects incomplete configuration without leaking credentials", async () => {
  const factory = createSequelizeAdapter({ dialect: "postgres", SequelizeClass: FakeSequelize });
  const adapter = factory({ username: "private-user", password: "private-password" });
  await assert.rejects(adapter.connect(), (error) => {
    assert.equal(error.code, "DATABASE_CONFIG_INVALID");
    assert.equal(error.message.includes("private-password"), false);
    return true;
  });
});

test("SQLite adapter wraps an injected connection and does not close shared connection", async () => {
  let closed = false;
  const sqlite = {
    open: true,
    prepare(sql) {
      assert.equal(sql, "SELECT 1 AS health_check");
      return { get: () => ({ health_check: 1 }) };
    },
    close() { closed = true; },
  };
  const adapter = createSqliteAdapter({ connection: sqlite });
  await adapter.connect();
  assert.equal((await adapter.healthCheck()).status, "CONNECTED");
  await adapter.close();
  assert.equal(closed, false);
});

test("SQLite adapter refuses to create or open a database implicitly", async () => {
  const adapter = createSqliteAdapter();
  await assert.rejects(adapter.connect(), { code: "SQLITE_CONNECTION_REQUIRED" });
});

test("default registry wires all supported adapters without connecting them", () => {
  const manager = registerDefaultDatabaseAdapters(new DatabaseConnectionManager(), {
    sqliteConnection: {
      open: true,
      prepare: () => ({ get: () => ({ health_check: 1 }) }),
    },
  });

  for (const [type, id] of [
    ["mysql", "mysql-1"], ["mariadb", "mariadb-1"], ["postgres", "postgres-1"],
    ["mssql", "mssql-1"], ["sqlite", "sqlite-1"],
  ]) {
    assert.equal(manager.addConnection({ id, name: id, type }).status, "REGISTERED");
  }
  assert.equal(manager.listConnections().length, 5);
});
