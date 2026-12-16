-- Per-user saved Task Management filter views.
-- Additive migration: existing task and user records are untouched.
BEGIN;

CREATE TABLE IF NOT EXISTS public.user_saved_filter_views (
  id bigserial PRIMARY KEY,
  user_id bigint NOT NULL,
  name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at text NOT NULL,
  updated_at text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_saved_filter_views_user_name
  ON public.user_saved_filter_views (user_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_user_saved_filter_views_user_updated
  ON public.user_saved_filter_views (user_id, updated_at DESC);

COMMIT;
