# Backend migration plan
## Objective
Move all required functionality from the existing backend into this feature-based modular monolith. Keep `backend/` running and unchanged as the reference implementation until feature parity, regression, security and data-compatibility checks pass. Remove it only in a separately approved final cleanup after cutover.

## Structure contract
- `src/app`: bootstrap, composition root, feature registry and route mounting only.
- `src/core`: cross-cutting infrastructure (configuration, HTTP, errors, logging, Redis, security, service container).
- `src/modules/<feature>/api`: routers, controllers, request/response validation and middleware bindings.
- `src/modules/<feature>/application`: use-cases and orchestration; no Express or Sequelize imports.
- `src/modules/<feature>/domain`: entities, policies, value objects and repository ports; no infrastructure imports.
- `src/modules/<feature>/infrastructure`: Sequelize repositories/models, Redis adapters, external providers and persistence.
- `src/shared`: stable cross-feature contracts, events and constants.
- `tests`: unit, integration, architecture and regression tests.

## Migration order
1. Structural foundation: catalog, registry, composition and dependency rules.
2. Configuration and infrastructure: environment validation, Redis lifecycle, database connection manager, provider adapters and health/readiness.
3. Identity: legacy user/role models, login, logout, password lifecycle, user administration and sessions.
4. Authorization: role/menu modules, access-code assignment and authorization middleware.
5. Transport encryption: one `ENCRYPTION_ENABLED=true|false` environment variable, encrypted request/response contract, Redis-backed crypto sessions and client compatibility tests.
6. Shared platform: audit, approvals, notifications, settings and storage.
7. Domain features: AI providers/models/profiles, conversations/chat, knowledge and attendance.
8. Remaining legacy routes/controllers/helpers: migrate by feature, not by copying the old folder wholesale.
9. Parity verification: compare route contracts, model fields/associations, permissions, response shapes, encryption behavior and database ownership; run regression tests against non-production test databases.
10. Cutover: explicit approval, controlled deployment and rollback plan.
11. Cleanup: remove `backend/` only after successful cutover and verified backup/rollback window.

## Migration rules
- Preserve existing table names, columns, primary keys, indexes, and API contracts unless a separately reviewed migration is approved.
- Sequelize associations describe application relations; do not silently add database foreign-key constraints.
- Redis is the shared store for sessions, rate limits, queues and encryption session state; app startup must remain resilient to optional infrastructure outages according to the feature's declared fallback policy.
- Never place secrets, database files, user data or backups in Git.
- Do not use schema sync or destructive migrations as an automatic startup side effect.
- Every migrated route must have explicit authentication, authorization, validation, error mapping and tests.
- Do not delete the old implementation while any route, model, helper, background job or data migration remains unverified.
