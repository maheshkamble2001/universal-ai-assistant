import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { registerSqliteSyncModels } from "./registerSqliteSyncModels.js";

test("registers sync device and event models on Supabase without syncing tables", async () => {
  const supabase = new Sequelize("postgres://test:test@127.0.0.1:5432/sqlite_sync_models_test", {
    dialect: "postgres", logging: false, retry: { max: 0 },
  });
  try {
    const models = registerSqliteSyncModels(supabase);
    assert.equal(models.SyncDevice.sequelize, supabase);
    assert.equal(models.SyncDevice.tableName, "app_sqlite_sync_devices");
    assert.equal(models.SyncEvent.sequelize, supabase);
    assert.equal(models.SyncEvent.tableName, "app_sqlite_sync_events");
    assert.equal(models.SyncEvent.rawAttributes.payload_ciphertext.allowNull, false);
    assert.equal(models.SyncEvent.rawAttributes.payload_iv.allowNull, false);
    assert.equal(models.SyncEvent.rawAttributes.payload_auth_tag.allowNull, false);
    assert.equal(supabase.models.SqliteSyncEvent, models.SyncEvent);
    assert.equal(supabase.isDefined("SqliteSyncDevice"), true);
  } finally {
    await supabase.close();
  }
});

test("registration is idempotent on the same Supabase connection", async () => {
  const supabase = new Sequelize("postgres://test:test@127.0.0.1:5432/sqlite_sync_models_idempotent_test", {
    dialect: "postgres", logging: false, retry: { max: 0 },
  });
  try {
    const first = registerSqliteSyncModels(supabase);
    const second = registerSqliteSyncModels(supabase);
    assert.equal(first.SyncDevice, second.SyncDevice);
    assert.equal(first.SyncEvent, second.SyncEvent);
  } finally {
    await supabase.close();
  }
});

test("rejects a non-Sequelize connection", () => {
  assert.throws(() => registerSqliteSyncModels({}), /Supabase Sequelize connection/);
});
