import { DataTypes, Sequelize } from "sequelize";

/**
 * Registers central sync models on Supabase.
 * This is model metadata only; it never creates or alters remote tables.
 */
export function registerSqliteSyncModels(supabase) {
  if (!(supabase instanceof Sequelize)) {
    throw new TypeError("A Supabase Sequelize connection is required.");
  }
  const define = (name, tableName, attributes) => supabase.models[name] || supabase.define(
    name,
    attributes,
    { tableName, timestamps: false, freezeTableName: true },
  );

  const SyncDevice = define("SqliteSyncDevice", "app_sqlite_sync_devices", {
    device_id: { type: DataTypes.TEXT, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    device_name: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "ACTIVE" },
    registered_at: { type: DataTypes.TEXT, allowNull: false },
    last_seen_at: { type: DataTypes.TEXT, allowNull: false },
    revoked_at: { type: DataTypes.TEXT, allowNull: true },
  });

  const SyncEvent = define("SqliteSyncEvent", "app_sqlite_sync_events", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    event_id: { type: DataTypes.TEXT, allowNull: false },
    device_id: { type: DataTypes.TEXT, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    source_database: { type: DataTypes.TEXT, allowNull: false },
    table_name: { type: DataTypes.TEXT, allowNull: false },
    operation: { type: DataTypes.TEXT, allowNull: false },
    primary_key_json: { type: DataTypes.TEXT, allowNull: false },
    payload_ciphertext: { type: DataTypes.TEXT, allowNull: false },
    payload_iv: { type: DataTypes.TEXT, allowNull: false },
    payload_auth_tag: { type: DataTypes.TEXT, allowNull: false },
    payload_hash: { type: DataTypes.TEXT, allowNull: false },
    event_created_at: { type: DataTypes.TEXT, allowNull: false },
    received_at: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.TEXT, allowNull: false, defaultValue: "RECEIVED" },
  });

  return Object.freeze({ SyncDevice, SyncEvent });
}
