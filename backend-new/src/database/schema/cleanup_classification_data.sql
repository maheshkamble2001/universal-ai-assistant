-- Classification data cleanup for the Human Activity Classification redesign.
-- IMPORTANT:
--   * Deletes ROWS only; it does not drop or alter any table, index, sequence, or schema.
--   * Scope is limited to the classification module's registry, candidates, values,
--     legacy management tables, relationships, aliases, and generation history.
--   * Review the NOTICE row counts in the Supabase SQL Editor after execution.
-- Run explicitly against the Supabase PostgreSQL database.

BEGIN;

DO $cleanup$
DECLARE
  table_name TEXT;
  deleted_count BIGINT;
  classification_tables TEXT[] := ARRAY[
    'classification_generation_runs',
    'classification_aliases',
    'classification_relationships',
    'classification_professions',
    'classification_roles',
    'classification_designations',
    'classification_skills',
    'classification_expertise',
    'classification_categories',
    'classification_responsibilities',
    'classification_departments',
    'classification_businesses',
    'classification_industries',
    'classification_requirements',
    'classification_goals',
    'classification_objectives',
    'classification_projects',
    'classification_clients',
    'classification_processes',
    'classification_workflows',
    'classification_locations',
    'classification_resources',
    'classification_tools',
    'classification_type_values',
    'classification_type_candidates',
    'classification_type_registry'
  ];
BEGIN
  FOREACH table_name IN ARRAY classification_tables LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I', table_name);
      GET DIAGNOSTICS deleted_count = ROW_COUNT;
      RAISE NOTICE 'Cleaned public.%: % row(s) deleted', table_name, deleted_count;
    ELSE
      RAISE NOTICE 'Skipped public.%: table does not exist', table_name;
    END IF;
  END LOOP;
END
$cleanup$;

COMMIT;
