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
    if (Object.hasOwn(columns, "attachments")) {
      console.log("Chat attachments migration already applied; no schema changes were made.");
      return;
    }
    await queryInterface.addColumn("messages", "attachments", {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
    }, { transaction });
    console.log("Added messages.attachments on the Supabase application database.");
  });
} finally {
  await runtime.close();
}
