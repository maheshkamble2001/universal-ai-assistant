-- Global Task Management filters and optional task-classification links.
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

-- Create the optional task-to-classification relationship table when absent.
-- collection_id is nullable so independent tasks can be classified before
-- they are assigned to a collection. Classification IDs are polymorphic
-- references to classification record tables; no database FK is imposed.
CREATE TABLE IF NOT EXISTS public.task_classification_links (
  id bigserial PRIMARY KEY,
  collection_id bigint NULL,
  task_id bigint NOT NULL,
  classification_type text NOT NULL,
  classification_id bigint NOT NULL,
  relationship_type text NOT NULL DEFAULT 'RELATED_TO',
  source text NOT NULL DEFAULT 'MANUAL',
  created_by_user_id bigint NULL,
  created_at text NOT NULL,
  archived_at text NULL
);

-- Also make older installations compatible with independent tasks.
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

CREATE INDEX IF NOT EXISTS idx_task_classification_links_task
  ON public.task_classification_links (task_id)
  WHERE archived_at IS NULL;

COMMIT;
