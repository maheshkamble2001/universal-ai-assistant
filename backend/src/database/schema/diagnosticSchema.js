export function initializeDiagnosticSchema(db) {
  const migrate = db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const migrationName = "202611170003-create-system-diagnostic-events";
    const applied = db.prepare(
      "SELECT name FROM app_schema_migrations WHERE name = ?"
    ).get(migrationName);
    if (applied) return;

    db.exec(`
      CREATE TABLE IF NOT EXISTS system_diagnostic_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_id TEXT NOT NULL UNIQUE,
        user_id INTEGER,
        error_type TEXT NOT NULL,
        error_code TEXT,
        http_status INTEGER NOT NULL,
        method TEXT NOT NULL,
        route TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_system_diagnostic_events_created
        ON system_diagnostic_events(created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_system_diagnostic_events_status
        ON system_diagnostic_events(http_status, created_at DESC);
    `);

    db.prepare(
      "INSERT INTO app_schema_migrations (name) VALUES (?)"
    ).run(migrationName);
  });
  migrate();
}

export default initializeDiagnosticSchema;
