-- Allow independent tasks that are not yet linked to a collection or category.
-- Additive and data-preserving: existing task relationships remain unchanged.
ALTER TABLE public.tasks
  ALTER COLUMN collection_id DROP NOT NULL,
  ALTER COLUMN category_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_owner_updated_unlinked
  ON public.tasks (owner_user_id, updated_at DESC)
  WHERE archived_at IS NULL;

-- Status history must also support tasks that have not been linked to collections.
ALTER TABLE public.task_status_history
  ALTER COLUMN collection_id DROP NOT NULL;
