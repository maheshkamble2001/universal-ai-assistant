import test from "node:test";
import assert from "node:assert/strict";
import { createDatabaseFailoverExecutor, isTransientDatabaseFailure } from "../../../../src/modules/databases/application/createDatabaseFailoverExecutor.js";

function runtime({ primary = {}, sqlite = {} } = {}) {
  return {
    getAdapter(id) {
      if (id === "sqlite") {
        if (!sqlite.available) throw Object.assign(new Error("SQLite unavailable"), { code: "DATABASE_UNAVAILABLE" });
        return sqlite.adapter || { type: "sqlite" };
      }
      if (!primary.available) throw Object.assign(new Error("Primary unavailable"), { code: "DATABASE_UNAVAILABLE" });
      return primary.adapter || { type: id };
    },
  };
}

test("uses the owning primary database when it is available", async () => {
  const executor = createDatabaseFailoverExecutor({ databaseRuntime: runtime({ primary: { available: true } }) });
  const result = await executor.execute({
    primaryDatabase: "neon",
    operation: "users.read",
    executePrimary: async (adapter) => adapter.type,
    executeSqliteFallback: async () => assert.fail("SQLite fallback must not run"),
  });
  assert.deepEqual(result, { data: "neon", database: "neon", mode: "primary", operation: "users.read" });
});

test("uses SQLite when the primary database is unavailable", async () => {
  const executor = createDatabaseFailoverExecutor({ databaseRuntime: runtime({ sqlite: { available: true } }), logger: { warn() {} } });
  const result = await executor.execute({
    primaryDatabase: "supabase",
    operation: "settings.update",
    executePrimary: async () => assert.fail("Primary callback must not run"),
    executeSqliteFallback: async (adapter, context) => ({ adapter: adapter.type, context }),
  });
  assert.equal(result.database, "sqlite");
  assert.equal(result.mode, "fallback");
  assert.equal(result.primaryDatabase, "supabase");
  assert.equal(result.data.adapter, "sqlite");
  assert.equal(result.data.context.operation, "settings.update");
});

test("does not fail over for validation or constraint errors", async () => {
  const executor = createDatabaseFailoverExecutor({ databaseRuntime: runtime({ primary: { available: true }, sqlite: { available: true } }) });
  const invalid = Object.assign(new Error("Unique constraint violation"), { code: "SequelizeUniqueConstraintError" });
  await assert.rejects(executor.execute({
    primaryDatabase: "prisma",
    operation: "provider.create",
    executePrimary: async () => { throw invalid; },
    executeSqliteFallback: async () => assert.fail("Non-connectivity errors must not be replayed"),
  }), (error) => error === invalid);
});

test("reports both database failures without hiding either error code", async () => {
  const executor = createDatabaseFailoverExecutor({ databaseRuntime: runtime(), logger: { warn() {} } });
  await assert.rejects(executor.execute({
    primaryDatabase: "neon",
    operation: "workspace.create",
    executePrimary: async () => null,
    executeSqliteFallback: async () => null,
  }), (error) => error.code === "DATABASE_PRIMARY_AND_BACKUP_UNAVAILABLE"
    && error.primaryErrorCode === "DATABASE_UNAVAILABLE"
    && error.backupErrorCode === "DATABASE_UNAVAILABLE");
});

test("recognizes common transient database connectivity failures", () => {
  assert.equal(isTransientDatabaseFailure(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })), true);
  assert.equal(isTransientDatabaseFailure(Object.assign(new Error("invalid input"), { code: "SequelizeValidationError" })), false);
});
