# Universal AI Assistant — New Backend

This is the clean, parallel backend architecture. The existing `backend/` remains the active and authoritative runtime until migration, parity checks, and explicit cutover approval are complete.

## Architecture

- Feature-based modular monolith.
- Each business module owns its API, application use-cases, domain rules, and infrastructure adapters.
- `core/` contains cross-cutting runtime concerns only.
- `shared/` contains stable contracts and cross-module events, not business logic.
- Database access is adapter-based and injected; modules must not create ad-hoc database connections.
- Provider credentials must never be logged or returned by APIs.
- Protected configuration, migration, deployment, and destructive operations remain Master Admin approval-gated.

## Migration safety rules

1. Do not delete, rename, or modify the existing `backend/` runtime as part of this parallel build.
2. Do not copy secrets, live database files, backups, or user data into this folder.
3. Preserve current API contracts and authorization behavior when a feature is migrated.
4. Migrate one feature at a time; add compatibility tests before cutover.
5. Keep database schema changes additive and reviewed. Never reset or overwrite existing data.
6. Do not switch the application entry point until all required tests pass and the user explicitly approves cutover.

## Current status

Architecture scaffold only. Existing feature code has not yet been migrated. See `MIGRATION-PLAN.md` for the staged approach.
