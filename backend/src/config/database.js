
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

export default db;
