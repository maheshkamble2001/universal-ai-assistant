
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database file: backend/data/universal-ai-assistant.sqlite
const databasePath = path.resolve(
  __dirname,
  "../../data/universal-ai-assistant.sqlite"
);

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

export default db;
