# Aether Central Workflow Management

## Database setup

Apply `backend-new/src/database/schema/aether_workflow_management.sql` to the existing Supabase PostgreSQL database before using the Admin page. This script creates only the two Aether workflow registry tables; it does not reset, migrate, or modify existing task/provider data.

## Runtime API

All routes are authenticated and require Master Admin authorization:

- `GET /api/admin/workflows` — list registered workflows and stored versions.
- `POST /api/admin/workflows/sync` — import missing entries from the code-owned initial registry. Existing workflow keys and versions are never overwritten.
- `GET /api/admin/workflows/:id/versions` — read immutable version history.
- `POST /api/admin/workflows/:id/versions` — create a draft version. Body: `{ "definition": {}, "changeSummary": "..." }`.
- `POST /api/admin/workflows/:id/versions/:versionId/approve` — approve a draft and set it as the active version.

## Change safety

A draft never becomes active automatically. Approval updates the active version pointer in a database transaction. Version snapshots are retained; no update endpoint overwrites an existing snapshot.

## Current limitation

This establishes the persisted registry, initial import, draft creation, history and approval lifecycle. Existing Aether task/AI services still execute through their current code-defined pipelines. They do not yet read the approved workflow JSON at runtime, and approval does not automatically rewrite source files, prompts, routes, tests or deployment artifacts. Dependency graph validation, impact analysis, controlled runtime adapters and automated test generation are follow-on work.
