
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeProviderRegistrySchema } from "../database/schema/providerRegistrySchema.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database file: backend/data/universal-ai-assistant.sqlite
const databasePath = process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH
  ? path.resolve(process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH)
  : path.resolve(__dirname, "../../data/universal-ai-assistant.sqlite");

const db = new Database(databasePath);

// Enable foreign-key support
db.pragma("foreign_keys = ON");

// Verify database connection
console.log("SQLite database connected successfully.");

// Step 30.2: Safe migration for conversation AI profiles
const conversationsTable = db
  .prepare(
    `SELECT name
     FROM sqlite_master
     WHERE type = 'table' AND name = 'conversations'`
  )
  .get();

if (conversationsTable) {
  const columns = db.pragma("table_info(conversations)");
  const profileIdExists = columns.some(
    (column) => column.name === "profile_id"
  );

  if (!profileIdExists) {
    db.exec(`
      ALTER TABLE conversations
      ADD COLUMN profile_id INTEGER
      REFERENCES ai_profiles(id) ON DELETE SET NULL
    `);

    console.log(
      "Database migration completed: conversations.profile_id added."
    );
  } else {
    console.log(
      "Database migration skipped: conversations.profile_id already exists."
    );
  }
}


/* AI Model Registry migration */
db.exec(`
  CREATE TABLE IF NOT EXISTS ai_models (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_id INTEGER NOT NULL,
    model_key TEXT NOT NULL,
    display_name TEXT NOT NULL,
    version_label TEXT,
    configuration_json TEXT NOT NULL DEFAULT '{}',
    is_enabled INTEGER NOT NULL DEFAULT 0
      CHECK (is_enabled IN (0, 1)),
    last_test_status TEXT NOT NULL DEFAULT 'unknown'
      CHECK (
        last_test_status IN ('unknown', 'working', 'failed')
      ),
    last_tested_at TEXT,
    last_response_ms INTEGER,
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (provider_id, model_key),

    FOREIGN KEY (provider_id)
      REFERENCES ai_providers(id)
      ON DELETE RESTRICT,

    FOREIGN KEY (created_by)
      REFERENCES users(id)
      ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS ai_model_test_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    model_id INTEGER NOT NULL,
    success INTEGER NOT NULL
      CHECK (success IN (0, 1)),
    response_ms INTEGER,
    message TEXT NOT NULL,
    tested_by INTEGER,
    tested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (model_id)
      REFERENCES ai_models(id)
      ON DELETE CASCADE,

    FOREIGN KEY (tested_by)
      REFERENCES users(id)
      ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_ai_models_provider
    ON ai_models(provider_id);

  CREATE INDEX IF NOT EXISTS idx_ai_model_test_logs_model
    ON ai_model_test_logs(model_id, tested_at);
`);


// Reference-safe catalogue is additive; existing runtime Provider tables and keys are untouched.
initializeProviderRegistrySchema(db);

export default db;
