
import { Sequelize } from "sequelize";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Existing SQLite database path
const databasePath = path.resolve(
  __dirname,
  "../../../data/universal-ai-assistant.sqlite"
);

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: databasePath,
  logging: false,
});

// Test database connection
export async function connectDatabase() {
  try {
    await sequelize.authenticate();
    console.log("Sequelize database connected successfully.");
  } catch (error) {
    console.error("Database connection failed:", error.message);
    throw error;
  }
}

export default sequelize;
