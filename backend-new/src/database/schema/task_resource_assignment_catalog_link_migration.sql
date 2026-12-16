-- Link reusable catalog resources to task-specific assignments.
-- Apply only after:
-- 1) task_resources_catalog_migration.sql
-- 2) task_resource_assignments_migration.sql
-- Additive and safe for existing assignment rows.
ALTER TABLE public.task_resource_assignments
  ADD COLUMN IF NOT EXISTS resource_id BIGINT NULL;

CREATE INDEX IF NOT EXISTS task_resource_assignments_resource_id_idx
  ON public.task_resource_assignments(resource_id)
  WHERE resource_id IS NOT NULL AND archived_at IS NULL;
