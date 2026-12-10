-- Apply once to existing Supabase installations after task_ai_autonomy_and_audit.sql.
-- Enables audit entries for AI-generated collections before a collection ID exists.
ALTER TABLE task_ai_action_audit_logs
  ALTER COLUMN collection_id DROP NOT NULL;

ALTER TABLE task_ai_action_audit_logs
  DROP CONSTRAINT IF EXISTS task_ai_action_audit_logs_action_check;

ALTER TABLE task_ai_action_audit_logs
  ADD CONSTRAINT task_ai_action_audit_logs_action_check
  CHECK (action IN ('CREATE', 'UPDATE', 'DELETE', 'STRUCTURE_GENERATE'));


-- Management AI no longer uses separate RBAC permission records.
ALTER TABLE task_ai_action_audit_logs
  ALTER COLUMN permission DROP NOT NULL;
