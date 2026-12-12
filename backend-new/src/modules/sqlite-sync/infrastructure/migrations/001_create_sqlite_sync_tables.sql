-- Additive central SQLite sync schema for Supabase PostgreSQL.
-- Safe to run more than once. Existing application tables and rows are untouched.

CREATE TABLE IF NOT EXISTS app_sqlite_sync_devices (
  device_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  device_name TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED')),
  registered_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_app_sqlite_sync_devices_user_status
  ON app_sqlite_sync_devices (user_id, status);

CREATE TABLE IF NOT EXISTS app_sqlite_sync_events (
  id BIGSERIAL PRIMARY KEY,
  event_id TEXT NOT NULL,
  device_id TEXT NOT NULL REFERENCES app_sqlite_sync_devices(device_id),
  user_id INTEGER NOT NULL,
  source_database TEXT NOT NULL,
  table_name TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'UPSERT', 'DELETE')),
  primary_key_json TEXT NOT NULL,
  payload_ciphertext TEXT NOT NULL,
  payload_iv TEXT NOT NULL,
  payload_auth_tag TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  event_created_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'RECEIVED'
    CHECK (status IN ('RECEIVED', 'APPLIED', 'CONFLICT', 'REJECTED')),
  CONSTRAINT uq_app_sqlite_sync_events_device_event UNIQUE (device_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_app_sqlite_sync_events_user_received
  ON app_sqlite_sync_events (user_id, received_at);

CREATE INDEX IF NOT EXISTS idx_app_sqlite_sync_events_device_status
  ON app_sqlite_sync_events (device_id, status, received_at);

-- Supports owner-scoped cursor pulls without scanning the complete event history.
CREATE INDEX IF NOT EXISTS idx_app_sqlite_sync_events_pull_cursor
  ON app_sqlite_sync_events (user_id, status, id);
