import db from "../config/database.js";
import { initializeAiProviderSchema } from "../database/schema/aiProviderSchema.js";

try {
  initializeAiProviderSchema(db);
  console.log("AI providers table created or already exists.");

  const tables = db.prepare(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name = 'ai_providers'
  `).all();

  console.table(tables);
} catch (error) {
  console.error("Failed to create AI providers table:", error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
