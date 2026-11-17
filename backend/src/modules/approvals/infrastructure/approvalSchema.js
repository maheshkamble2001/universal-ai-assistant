export function initializeApprovalSchema(db) {
  const migrate = db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const migrationName = "202611170001-create-approval-tables";
    const alreadyApplied = db.prepare(
      "SELECT name FROM app_schema_migrations WHERE name = ?"
    ).get(migrationName);

    if (alreadyApplied) return;

    db.exec(`
    CREATE TABLE IF NOT EXISTS approval_requests (
      id TEXT PRIMARY KEY,
      request_type TEXT NOT NULL,
      requested_by_type TEXT NOT NULL,
      requested_by_id TEXT NOT NULL,
      target_json TEXT NOT NULL,
      action_json TEXT NOT NULL,
      plan_json TEXT NOT NULL,
      plan_version INTEGER NOT NULL CHECK (plan_version > 0),
      plan_hash TEXT NOT NULL,
      risk_level TEXT NOT NULL
        CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
      required_permissions_json TEXT NOT NULL,
      status TEXT NOT NULL
        CHECK (status IN (
          'PENDING_APPROVAL',
          'APPROVED',
          'REJECTED',
          'EXPIRED',
          'INVALIDATED',
          'EXECUTION_AUTHORIZED',
          'EXECUTING',
          'SUCCEEDED',
          'FAILED',
          'CANCELLED'
        )),
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      decision_json TEXT,
      execution_json TEXT,
      expired_at TEXT,
      invalidated_at TEXT,
      created_record_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_approval_requests_status_created
      ON approval_requests(status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_approval_requests_requester
      ON approval_requests(requested_by_type, requested_by_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS approval_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      approval_request_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (approval_request_id)
        REFERENCES approval_requests(id)
        ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_approval_events_request_created
      ON approval_events(approval_request_id, created_at, id);
    `);

    db.prepare(
      "INSERT INTO app_schema_migrations (name) VALUES (?)"
    ).run(migrationName);
  });

  migrate();
}

export default initializeApprovalSchema;
