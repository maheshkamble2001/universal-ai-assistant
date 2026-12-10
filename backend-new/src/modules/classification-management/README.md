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

## Classification type registry

The independent type-definition registry is stored separately from the 20 value-record tables:

- Table: `classification_type_registry`
- Sequelize model: `models.supabase.classification.typeRegistry`
- It defines what a classification type is (for example Profession, Skill, Industry); it does not store values such as Software Developer or JavaScript.
- Type definitions include a stable key, display name, description, dimension/group, purpose, optional parent type key, value model, hierarchy/relationship capabilities, scope, source and lifecycle status.
- The registry is intentionally open-ended. The current 20 value-record tables are not an exhaustive list of allowed type definitions.

## Candidate discovery inbox

Potential classification concepts are collected separately from approved type definitions:

- Table: `classification_type_candidates`
- Sequelize model: `models.supabase.classification.typeCandidates`
- `candidate_kind` distinguishes `TYPE`, `ATTRIBUTE`, `CONTEXT_DIMENSION` and `RELATIONSHIP`.
- `review_status` tracks `PENDING`, `IN_REVIEW`, `ACCEPTED`, `MERGED` and `REJECTED`.
- Possible duplicate links and overlap/review notes are retained for human review.
- Candidates are not automatically inserted into the master registry. In particular, a concept such as recurrence or duration may be a task-context attribute rather than a standalone classification type.
- The schema script includes an initial broad discovery catalogue across Work Identity, Capabilities, Work Nature, Work Context, Outcomes, Social Interaction, Governance, Lifecycle and Temporal Context.
- Seed entries use `source = SYSTEM` and `review_status = PENDING`; rerunning the schema script does not add duplicate candidate keys/kinds.
- The catalogue deliberately includes attributes, context dimensions and relationships alongside possible types so they can be filtered and reviewed rather than blindly promoted.
- To load the new candidate catalogue in an existing database, rerun `src/database/schema/classification_type_registry.sql` in the Supabase SQL Editor. The statements use `IF NOT EXISTS` and an idempotent seed check.
- `GET /classifications/type-candidates/:id/overlaps?limit=20` — compare one candidate with the current review pool and return possible duplicates, overlaps and related concepts.
- Detection is deterministic and rule-based: normalized names/keys, text similarity, shared description terms, candidate kind, proposed dimension, and a small curated concept map (for example Profession/Occupation).
- Detection is advisory only. It does not change candidate review status, merge records, or promote candidates. It reports the method and number of candidates scanned; the comparison pool is capped at 2,000 records.
- This is not semantic AI analysis; future AI-assisted discovery can add a separate reviewable signal without replacing manual review.
- `GET /classifications/type-candidates/groups?status=ALL&kind=TYPE` — returns candidates grouped by proposed dimension, including candidate totals and counts by kind/review status.
- Candidates without a proposed dimension are grouped under `UNASSIGNED`. Grouping is a read-only view; it does not rewrite candidate dimensions or review states.
- Grouping currently scans at most 2,000 candidates per request and reports whether the result may be truncated.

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

The classification value-record CRUD API and UI are separate from the type registry. Type registry CRUD, candidate discovery, duplicate/overlap review, grouping and AI-assisted collection will be implemented as subsequent steps. No type candidates are auto-approved or converted into value-record tables.
