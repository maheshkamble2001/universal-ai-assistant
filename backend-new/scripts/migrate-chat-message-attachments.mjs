import { config as loadDotEnv } from "dotenv";
import { DataTypes } from "sequelize";
import { loadConfig } from "../src/core/config/env.js";
import { createDatabaseRuntime } from "../src/modules/databases/application/databaseRuntime.js";

loadDotEnv({ path: ".env" });
const environment = process.env.NODE_ENV || "development";
if (environment === "development") loadDotEnv({ path: ".env.development", override: true });
else if (environment === "production") loadDotEnv({ path: ".env.production", override: true });

const config = loadConfig();
const runtime = createDatabaseRuntime({ definitions: config.databaseConnections, logger: console });

try {
  const statuses = await runtime.initialize();
  const supabaseStatus = statuses.find((item) => item.id === "supabase");
  if (supabaseStatus?.status !== "CONNECTED") {
    throw Object.assign(new Error("Supabase must be connected before applying the chat attachments migration."), {
      code: supabaseStatus?.lastErrorCode || "SUPABASE_UNAVAILABLE",
    });
  }

  const sequelize = runtime.getSequelize("supabase");
  const queryInterface = sequelize.getQueryInterface();
  await sequelize.transaction(async (transaction) => {
    const columns = await queryInterface.describeTable("messages", { transaction });
    const additions = [
      ["attachments", { type: DataTypes.JSONB, allowNull: false, defaultValue: [] }],
      ["idempotency_key", { type: DataTypes.TEXT, allowNull: true }],
      ["processing_status", { type: DataTypes.TEXT, allowNull: false, defaultValue: "completed" }],
      ["processing_error", { type: DataTypes.TEXT, allowNull: true }],
    ];
    const added = [];
    for (const [column, definition] of additions) {
      if (Object.hasOwn(columns, column)) continue;
      await queryInterface.addColumn("messages", column, definition, { transaction });
      added.push(column);
    }
    const indexes = await queryInterface.showIndex("messages", { transaction });
    const indexName = "messages_conversation_idempotency_role_uq";
    if (!indexes.some((index) => index.name === indexName)) {
      await queryInterface.addIndex("messages", ["conversation_id", "idempotency_key", "role"], {
        name: indexName,
        unique: true,
        transaction,
      });
      added.push(indexName);
    }
    console.log(added.length
      ? `Added chat message schema elements: ${added.join(", ")} on Supabase.`
      : "Chat message schema is already up to date; no schema changes were made.");
  });
} finally {
  await runtime.close();
}
