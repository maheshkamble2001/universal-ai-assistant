-- Expand the existing operation constraint to include the UPSERT
-- operation emitted by the local SQLite model mirror. Safe to re-run.
ALTER TABLE app_sqlite_sync_events
  DROP CONSTRAINT IF EXISTS app_sqlite_sync_events_operation_check;

ALTER TABLE app_sqlite_sync_events
  ADD CONSTRAINT app_sqlite_sync_events_operation_check
  CHECK (operation IN ('INSERT', 'UPDATE', 'UPSERT', 'DELETE'));
