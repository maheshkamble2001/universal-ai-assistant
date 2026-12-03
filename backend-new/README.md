# New Backend

Parallel Feature-based Modular Monolith + Adapter Pattern. The existing `backend/` remains active and untouched until feature migration, parity tests, and explicit cutover approval.

- `src/app`: bootstrap and composition
- `src/core`: cross-cutting config, errors, HTTP, middleware, security, logging, utilities
- `src/modules/<feature>`: `api/`, `application/`, `domain/`, `infrastructure/`
- `src/shared`: contracts, events, types
- `tests`: unit, integration, architecture
- `scripts`: development, diagnostics, migrations

Do not copy secrets, live DB files, backups, or user data. Preserve current API contracts, auth, Master Admin approval gates, schemas, and data. Install from this folder with `npm install` to create its own lockfile.