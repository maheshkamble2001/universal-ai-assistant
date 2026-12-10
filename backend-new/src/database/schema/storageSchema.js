export function initializeStorageSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS storage_provider_accounts (
      id TEXT PRIMARY KEY,
      provider_key TEXT NOT NULL,
      display_name TEXT NOT NULL,
      storage_kind TEXT NOT NULL DEFAULT 'object',
      connection_status TEXT NOT NULL DEFAULT 'unknown'
        CHECK (connection_status IN ('connected', 'disconnected', 'error', 'unknown')),
      is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
      quota_bytes INTEGER CHECK (quota_bytes IS NULL OR quota_bytes >= 0),
      used_bytes INTEGER CHECK (used_bytes IS NULL OR used_bytes >= 0),
      quota_source TEXT,
      usage_source TEXT,
      last_checked_at TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_storage_provider_enabled
      ON storage_provider_accounts(is_enabled, provider_key);

    CREATE TABLE IF NOT EXISTS storage_allocation_buckets (
      id TEXT PRIMARY KEY,
      bucket_key TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      purpose TEXT NOT NULL,
      resource_type TEXT NOT NULL
        CHECK (resource_type IN ('files', 'documents', 'database', 'vectors', 'backups', 'other')),
      scope_type TEXT NOT NULL DEFAULT 'shared'
        CHECK (scope_type IN ('shared', 'model')),
      scope_key TEXT,
      provider_account_id TEXT,
      allocated_bytes INTEGER CHECK (allocated_bytes IS NULL OR allocated_bytes >= 0),
      used_bytes INTEGER CHECK (used_bytes IS NULL OR used_bytes >= 0),
      usage_source TEXT NOT NULL DEFAULT 'application_tracked',
      is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (provider_account_id)
        REFERENCES storage_provider_accounts(id) ON DELETE SET NULL,
      CHECK ((scope_type = 'shared' AND scope_key IS NULL) OR
             (scope_type = 'model' AND scope_key IS NOT NULL))
    );

    CREATE INDEX IF NOT EXISTS idx_storage_allocations_provider
      ON storage_allocation_buckets(provider_account_id, is_enabled);
    CREATE INDEX IF NOT EXISTS idx_storage_allocations_scope
      ON storage_allocation_buckets(scope_type, scope_key, is_enabled);

    CREATE TABLE IF NOT EXISTS storage_usage_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_account_id TEXT NOT NULL,
      quota_bytes INTEGER CHECK (quota_bytes IS NULL OR quota_bytes >= 0),
      used_bytes INTEGER CHECK (used_bytes IS NULL OR used_bytes >= 0),
      connection_status TEXT NOT NULL,
      source TEXT NOT NULL,
      captured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (provider_account_id)
        REFERENCES storage_provider_accounts(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_storage_snapshots_provider_time
      ON storage_usage_snapshots(provider_account_id, captured_at DESC);
  `);
}

export default initializeStorageSchema;
