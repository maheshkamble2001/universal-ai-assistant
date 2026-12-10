export function initializeFeatureRegistrySchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS feature_registry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feature_key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      lifecycle_status TEXT NOT NULL DEFAULT 'PLANNED'
        CHECK (lifecycle_status IN ('PLANNED', 'AVAILABLE', 'DEPRECATED')),
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_feature_registry_status
      ON feature_registry(lifecycle_status, name);
  `);
}

export default initializeFeatureRegistrySchema;
