-- Allow Classification Management records to be linked to independent tasks.
-- Apply only after task_relationships_and_lifecycle.sql and task_independent_records_migration.sql.
-- Additive/data-preserving: existing collection-scoped links remain unchanged.
ALTER TABLE public.task_classification_links
  ALTER COLUMN collection_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_task_classification_links_independent_task
  ON public.task_classification_links (task_id, archived_at)
  WHERE collection_id IS NULL;
