export function initializeAiProviderSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_providers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      provider_type TEXT NOT NULL DEFAULT 'external',
      base_url TEXT,
      encrypted_api_key TEXT,
      encryption_iv TEXT,
      encryption_auth_tag TEXT,
      default_model TEXT,
      is_enabled INTEGER NOT NULL DEFAULT 0
        CHECK (is_enabled IN (0, 1)),
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by)
        REFERENCES users(id)
        ON DELETE SET NULL
    );
  `);
}

export default initializeAiProviderSchema;
