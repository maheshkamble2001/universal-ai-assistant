# Classification Management

Classification Management is the reusable master-data layer used later to classify and find Human Tasks. It is intentionally separate from task records and from Task Collections.

## Independent classification types

Each type has its own table, Sequelize model, authenticated CRUD/search API and an isolated AI generation workflow (AI generation is a separate next implementation step):

1. `professions` — Profession
2. `roles` — Role
3. `designations` — Designation
4. `skills` — Skill
5. `expertise` — Expertise
6. `categories` — Category
7. `responsibilities` — Responsibility
8. `departments` — Department
9. `businesses` — Business
10. `industries` — Industry
11. `requirements` — Requirement
12. `goals` — Goal
13. `objectives` — Objective
14. `projects` — Project
15. `clients` — Client
16. `processes` — Process
17. `workflows` — Workflow
18. `locations` — Location
19. `resources` — Resource
20. `tools` — Tool

## User + AI data rules

- Both manual user entry and AI generation write to the same classification table.
- `source` identifies `MANUAL`, `AI`, `IMPORT` or `INTEGRATION`.
- `created_by` and `updated_by` are scalar user IDs; identity is stored in Neon.
- AI generation must be scoped to exactly one classification type and one requested mode.
- Existing records are never overwritten by Generate All / Generate Missing. Regenerate Selected must explicitly target selected records.
- Duplicate candidates are reported for review; no automatic merge.
- `visibility_scope` supports `SYSTEM`, `PERSONAL` and `WORKSPACE`.
- Parent-child and cross-type relationships are application-validated. No SQL foreign keys are created.

## Database ownership

Classification data belongs to Supabase PostgreSQL, the Human Activity / task data database. Apply `src/database/schema/classification_management.sql` explicitly before enabling the module. Sequelize model registration never calls `sync()` or `alter()`.

## Shared supporting tables

- `classification_relationships`: explicit cross-type relationships such as profession-to-role or role-to-responsibility.
- `classification_aliases`: alternate names and localized terms for search and duplicate detection.
- `classification_generation_runs`: audit of each independent AI generation run.

## Current implementation boundary

This commit adds the classification schema inventory and Sequelize model registration only. CRUD APIs, search, relationship validation, AI prompts/generation and UI are separate small implementation steps; no hierarchical bulk generation is included.
