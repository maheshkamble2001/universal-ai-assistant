-- Allow task dependencies to connect independent tasks and tasks across collections.
-- Apply after task_relationships_and_lifecycle.sql.
-- Existing collection_id values and dependency records are preserved.
ALTER TABLE public.task_dependencies
  ALTER COLUMN collection_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_task_dependencies_independent_task
  ON public.task_dependencies (task_id, archived_at)
  WHERE collection_id IS NULL;
