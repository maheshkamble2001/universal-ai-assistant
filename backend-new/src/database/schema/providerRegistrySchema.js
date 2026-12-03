export function initializeProviderRegistrySchema(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS provider_registry (
      id TEXT PRIMARY KEY,
      owner_user_id INTEGER,
      legacy_provider_id INTEGER,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      company TEXT,
      provider_type TEXT NOT NULL DEFAULT 'cloud',
      description TEXT,
      website_url TEXT,
      documentation_url TEXT,
      lifecycle_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (lifecycle_status IN ('ACTIVE', 'DEPRECATED', 'REVIEW', 'DELETED')),
      source_verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (source_verification_status IN ('UNVERIFIED', 'PENDING', 'VERIFIED')),
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (legacy_provider_id) REFERENCES ai_providers(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_provider_registry_global_slug
      ON provider_registry(slug) WHERE owner_user_id IS NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_provider_registry_user_slug
      ON provider_registry(owner_user_id, slug) WHERE owner_user_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_provider_registry_legacy_provider
      ON provider_registry(legacy_provider_id) WHERE legacy_provider_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_provider_registry_owner_status
      ON provider_registry(owner_user_id, lifecycle_status);

    CREATE TABLE IF NOT EXISTS provider_registry_versions (
      id TEXT PRIMARY KEY,
      provider_registry_id TEXT NOT NULL,
      version_type TEXT NOT NULL CHECK (version_type IN ('API', 'MODEL')),
      version_key TEXT NOT NULL,
      display_name TEXT NOT NULL,
      setup_json TEXT NOT NULL DEFAULT '{}',
      documentation_url TEXT,
      configuration_json TEXT NOT NULL DEFAULT '{}',
      compatibility_json TEXT NOT NULL DEFAULT '{}',
      availability_status TEXT NOT NULL DEFAULT 'UNKNOWN'
        CHECK (availability_status IN ('AVAILABLE', 'UNAVAILABLE', 'UNKNOWN')),
      running_status TEXT NOT NULL DEFAULT 'UNKNOWN'
        CHECK (running_status IN ('RUNNING', 'NOT_REACHABLE', 'ERROR', 'DISABLED', 'UNKNOWN', 'TESTING')),
      lifecycle_status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK (lifecycle_status IN ('ACTIVE', 'DEPRECATED', 'REVIEW', 'DELETED')),
      source_url TEXT,
      source_verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (source_verification_status IN ('UNVERIFIED', 'PENDING', 'VERIFIED')),
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (provider_registry_id, version_type, version_key),
      FOREIGN KEY (provider_registry_id) REFERENCES provider_registry(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_provider_registry_versions_provider
      ON provider_registry_versions(provider_registry_id, lifecycle_status);

    CREATE TABLE IF NOT EXISTS provider_version_details (
      version_id TEXT PRIMARY KEY,
      details_json TEXT NOT NULL,
      generation_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (generation_status IN ('UNVERIFIED', 'REVIEWED')),
      generated_by INTEGER,
      generated_at TEXT,
      updated_by INTEGER,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (version_id) REFERENCES provider_registry_versions(id) ON DELETE CASCADE,
      FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS provider_version_details_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version_id TEXT NOT NULL,
      details_json TEXT NOT NULL,
      generation_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
      change_type TEXT NOT NULL CHECK (change_type IN ('GENERATED', 'REGENERATED')),
      changed_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (version_id) REFERENCES provider_registry_versions(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_provider_version_details_history
      ON provider_version_details_history(version_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS provider_registry_references (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_registry_id TEXT NOT NULL,
      version_registry_id TEXT,
      user_id INTEGER NOT NULL,
      reference_type TEXT NOT NULL,
      reference_key TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (provider_registry_id) REFERENCES provider_registry(id) ON DELETE RESTRICT,
      FOREIGN KEY (version_registry_id) REFERENCES provider_registry_versions(id) ON DELETE RESTRICT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_provider_registry_references_provider
      ON provider_registry_references(provider_registry_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_provider_registry_references_version
      ON provider_registry_references(version_registry_id, is_active);

    CREATE TABLE IF NOT EXISTS provider_registry_regeneration_runs (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'PREVIEW'
        CHECK (status IN ('PREVIEW', 'APPLIED', 'DISMISSED')),
      preview_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      applied_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_provider_registry_regeneration_user
      ON provider_registry_regeneration_runs(user_id, created_at);
  `);
}
