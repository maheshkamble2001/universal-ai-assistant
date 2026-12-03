export function initializeAIOperationsSchema(db) {
  const migrate = db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const migrationName = "202611170002-create-ai-request-events";
    const alreadyApplied = db.prepare(
      "SELECT name FROM app_schema_migrations WHERE name = ?"
    ).get(migrationName);
    if (alreadyApplied) return;

    db.exec(`
      CREATE TABLE IF NOT EXISTS ai_request_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_id TEXT NOT NULL UNIQUE,
        user_id INTEGER,
        profile_id INTEGER,
        provider_name TEXT,
        model_name TEXT,
        outcome TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILURE')),
        http_status INTEGER NOT NULL,
        latency_ms INTEGER NOT NULL CHECK (latency_ms >= 0),
        failure_code TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (profile_id) REFERENCES ai_profiles(id) ON DELETE SET NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ai_request_events_created
        ON ai_request_events(created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_ai_request_events_outcome
        ON ai_request_events(outcome, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ai_request_events_provider
        ON ai_request_events(provider_name, created_at DESC);
    `);

    db.prepare(
      "INSERT INTO app_schema_migrations (name) VALUES (?)"
    ).run(migrationName);
  });

  migrate();
}

export default initializeAIOperationsSchema;
