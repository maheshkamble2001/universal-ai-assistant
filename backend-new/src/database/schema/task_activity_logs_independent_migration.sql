-- Apply after task_context_and_activity.sql.
-- Activity history must work for independent tasks as well as collection tasks.
ALTER TABLE public.task_activity_logs
  ALTER COLUMN collection_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_task_activity_logs_independent_task_time
  ON public.task_activity_logs (task_id, occurred_at DESC);
