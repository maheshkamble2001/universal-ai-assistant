# Backend migration plan

## Phase 0 — Parallel scaffold
- Create this isolated structure.
- Keep the current `backend/` unchanged and active.
- Record dependency and API contracts before moving each feature.

## Phase 1 — Runtime foundation
- Inspect and map current configuration, logging, error handling, middleware, auth, and database initialization.
- Implement dependency injection and app bootstrap in the new backend without connecting production data.
- Add architecture boundary tests.

## Phase 2 — Shared platform modules
- Migrate core security, request context, validation, error handling, and shared utilities.
- Preserve JWT, encryption, rate limits, and Master Admin authorization semantics.

## Phase 3 — Feature modules
- Migrate auth/users, approvals, AI/provider registry, admin, storage, utilities, and database management one at a time.
- Keep routes and response contracts compatible.
- Keep existing model/schema definitions authoritative until reviewed migrations are ready.

## Phase 4 — Database parity
- Add adapters for supported database engines.
- Add connection lifecycle, health checks, backup/restore, and monitoring.
- Implement replication/outbox and recovery semantics before claiming automatic failover.
- Test against isolated disposable databases only.

## Phase 5 — Verification
- Unit, integration, security, migration, and API contract tests.
- Compare behavior against the active backend.
- Verify no secret or user data is copied into source control.

## Phase 6 — Cutover
- Produce a migration report and rollback plan.
- Switch runtime only after all acceptance tests pass and the user explicitly approves.
- Retain the old backend until post-cutover verification is complete.
