export function initializeAIOperationsSchema(db) {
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
}

export default initializeAIOperationsSchema;
