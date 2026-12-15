-- Additive migration for Domain -> Management -> Task Collection -> Task -> Subtask.
-- Apply manually after task_collections.sql, task_items.sql and classification_management.sql.
-- Existing rows remain valid: all new hierarchy columns are nullable.
-- User ownership columns are unchanged; this migration creates no User relationship records
-- and adds no database foreign-key constraints.

ALTER TABLE task_collections
  ADD COLUMN IF NOT EXISTS domain_key TEXT NULL,
  ADD COLUMN IF NOT EXISTS primary_management_type TEXT NULL,
  ADD COLUMN IF NOT EXISTS primary_management_record_id BIGINT NULL;

ALTER TABLE task_collections
  DROP CONSTRAINT IF EXISTS chk_task_collections_domain_key;
ALTER TABLE task_collections
  ADD CONSTRAINT chk_task_collections_domain_key
  CHECK (domain_key IS NULL OR domain_key IN ('personal', 'professional', 'it'));

ALTER TABLE task_collections
  DROP CONSTRAINT IF EXISTS chk_task_collections_primary_management_pair;
ALTER TABLE task_collections
  ADD CONSTRAINT chk_task_collections_primary_management_pair
  CHECK (
    (primary_management_type IS NULL AND primary_management_record_id IS NULL)
    OR
    (primary_management_type IS NOT NULL AND primary_management_record_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_task_collections_domain_management
  ON task_collections (domain_key, primary_management_type, primary_management_record_id)
  WHERE archived_at IS NULL;

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS parent_task_id BIGINT NULL;

ALTER TABLE tasks
  DROP CONSTRAINT IF EXISTS chk_tasks_parent_not_self;
ALTER TABLE tasks
  ADD CONSTRAINT chk_tasks_parent_not_self
  CHECK (parent_task_id IS NULL OR parent_task_id <> id);

CREATE INDEX IF NOT EXISTS idx_tasks_parent_task
  ON tasks (collection_id, parent_task_id)
  WHERE archived_at IS NULL AND parent_task_id IS NOT NULL;
