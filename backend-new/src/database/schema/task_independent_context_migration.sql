-- Additive migration: permit context records for independent tasks.
-- Apply after task_context_and_activity.sql.
ALTER TABLE public.task_contexts
  ALTER COLUMN collection_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_task_contexts_independent_schedule
  ON public.task_contexts (planned_start_at)
  WHERE collection_id IS NULL;
