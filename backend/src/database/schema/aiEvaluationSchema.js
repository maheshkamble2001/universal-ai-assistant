export function initializeAIEvaluationSchema(db) {
  const migrate = db.transaction(() => {
    db.exec('CREATE TABLE IF NOT EXISTS app_schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    const migrationName = '202611180001-create-ai-evaluation';
    if (db.prepare('SELECT name FROM app_schema_migrations WHERE name = ?').get(migrationName)) return;
    db.exec(`
      CREATE TABLE IF NOT EXISTS ai_evaluation_datasets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
        description TEXT NOT NULL DEFAULT '',
        created_by INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE TABLE IF NOT EXISTS ai_evaluation_cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dataset_id INTEGER NOT NULL,
        prompt TEXT NOT NULL CHECK (length(prompt) BETWEEN 1 AND 4000),
        expected_output TEXT NOT NULL CHECK (length(expected_output) BETWEEN 1 AND 4000),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (dataset_id) REFERENCES ai_evaluation_datasets(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_ai_evaluation_cases_dataset ON ai_evaluation_cases(dataset_id, id);
      CREATE TABLE IF NOT EXISTS ai_evaluation_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dataset_id INTEGER NOT NULL,
        provider_id INTEGER,
        provider_name TEXT NOT NULL,
        model_name TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED')),
        total_cases INTEGER NOT NULL DEFAULT 0,
        successful_cases INTEGER NOT NULL DEFAULT 0,
        failed_cases INTEGER NOT NULL DEFAULT 0,
        average_score REAL NOT NULL DEFAULT 0,
        average_latency_ms INTEGER NOT NULL DEFAULT 0,
        created_by INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at TEXT,
        FOREIGN KEY (dataset_id) REFERENCES ai_evaluation_datasets(id) ON DELETE RESTRICT,
        FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE SET NULL,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ai_evaluation_runs_dataset ON ai_evaluation_runs(dataset_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS ai_evaluation_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id INTEGER NOT NULL,
        case_id INTEGER,
        status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILURE')),
        score REAL NOT NULL DEFAULT 0,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        actual_output TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (run_id) REFERENCES ai_evaluation_runs(id) ON DELETE CASCADE,
        FOREIGN KEY (case_id) REFERENCES ai_evaluation_cases(id) ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS idx_ai_evaluation_results_run ON ai_evaluation_results(run_id, id);
    `);
    db.prepare('INSERT INTO app_schema_migrations (name) VALUES (?)').run(migrationName);
  });
  migrate();

  const addLanguageColumn = db.transaction(() => {
    const columns = db.prepare("PRAGMA table_info(ai_evaluation_cases)").all();
    if (!columns.some((column) => column.name === "language")) {
      db.exec("ALTER TABLE ai_evaluation_cases ADD COLUMN language TEXT NOT NULL DEFAULT 'auto' CHECK (language IN ('auto', 'en', 'mr', 'hi', 'mixed'))");
    }
    const migrationName = "202611180002-add-evaluation-language";
    db.prepare("INSERT OR IGNORE INTO app_schema_migrations (name) VALUES (?)").run(migrationName);
  });
  addLanguageColumn();
}
export default initializeAIEvaluationSchema;