-- Global Task Management filters.
-- Safe, additive changes only: existing task records are retained.
BEGIN;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS domain_key text;

-- Backfill domain for tasks already assigned to a collection.
UPDATE public.tasks AS task
SET domain_key = collection.domain_key
FROM public.task_collections AS collection
WHERE task.collection_id = collection.id
  AND task.domain_key IS NULL
  AND collection.domain_key IS NOT NULL;

-- Independent tasks can be classified without requiring a collection.
ALTER TABLE public.task_classification_links
  ALTER COLUMN collection_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_owner_domain_status
  ON public.tasks (owner_user_id, domain_key, status)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_owner_collection_category
  ON public.tasks (owner_user_id, collection_id, category_id)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_owner_parent
  ON public.tasks (owner_user_id, parent_task_id)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_task_classification_links_task_filter
  ON public.task_classification_links (classification_type, classification_id, task_id)
  WHERE archived_at IS NULL;

COMMIT;
