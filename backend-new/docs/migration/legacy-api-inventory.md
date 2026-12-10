# Legacy API Migration Inventory

**Source:** `backend/src/app/app.js` and the legacy routers mounted there  
**Target:** `backend-new/src/app/routes.js`  
**Branch:** `architecture-improvement`

This is the migration control document. The legacy backend remains the source of truth for existing behavior until each route family is migrated and verified. Do not remove or disable legacy routes during parallel development.

## API mount-point inventory

| Legacy API prefix | Legacy router | Functionality to preserve | New architecture target | Status |
|---|---|---|---|---|
| `/api/crypto` | `modules/crypto/cryptoRoutes.js` | Crypto session establishment and payload encryption | `modules/transport-encryption` | PARTIAL - inspect route parity and protocol compatibility |
| `/api/auth` | `modules/auth/authRoutes.js` | Register, login, logout, current user, active sessions, revoke other sessions | `modules/identity` | PARTIAL - login/logout/me exist; registration and session endpoints pending |
| `/api/test/authorization` | `modules/admin/authorizationTestRoutes.js` | Authorization test/diagnostic endpoints | `modules/authorization` | NOT MIGRATED |
| `/api/admin` | `modules/admin/adminRoutes.js` | Dashboard, users, workspaces, security, sessions, AI operations, diagnostics, storage overview, monitoring, reports, backups, knowledge, provider setup, notifications and other admin operations | Feature modules under `modules/*`; admin composition only | NOT MIGRATED |
| `/api/ai` | `modules/ai/aiRoutes.js` | Chat, conversations, message history/export/delete, AI orchestration, knowledge context and telemetry | `modules/ai`, `modules/chat`, `modules/knowledge` | NOT MIGRATED |
| `/api/approvals` | `modules/approvals/approvalRoutes.js` | Submit/list/read approval requests, events, Master Admin decisions | `modules/approvals` | NOT MIGRATED |
| `/api/user-settings` | `modules/user-settings/userSettingsRoutes.js` | Read/update personal preferences and settings history | `modules/settings` | NOT MIGRATED |
| `/api/management-utilities` | `modules/utilities/managementUtilitiesRoutes.js` | Existing management utility APIs | `modules/management-utilities` | NOT MIGRATED |
| `/api/ai-utilities` | `modules/utilities/aiUtilitiesRoutes.js` | Existing AI utility APIs | `modules/ai-utilities` | NOT MIGRATED |
| `/api/provider-registry` | `modules/provider-registry/providerRegistryRoutes.js` | Personal/shared provider catalogue, versions, generated previews and version details | `modules/provider-registry` | NOT MIGRATED |
| `/api/storage` | `modules/storage/storageRoutes.js` | Storage provider listing and connection tests | `modules/storage` | NOT MIGRATED |
| `/api/database-providers` | `modules/database-providers/databaseProviderRoutes.js` | Database provider/configuration/connection operations | `modules/database-providers` | NOT MIGRATED |
| `/api/database-migration` | `modules/database-providers/databaseMigrationRoutes.js` | Schema/data migration operations | `modules/database-migration` | NOT MIGRATED |
| `/api/health` | Inline health route | API health and status | Core health endpoint | PARTIAL - new health endpoint exists; response contract differs |

## Existing new-backend route coverage

Currently registered in `backend-new/src/app/routes.js`:

- `POST /api/crypto/session`
- `GET /api/health`
- Identity router under `/api/auth` (login, logout, me, users as currently implemented)
- Authorization router under `/api/authorization` (menus, roles and permissions as currently implemented)

This means most legacy route families have not yet been migrated. Do not interpret a mounted prefix as complete endpoint parity.

## Migration rules

1. Preserve legacy request/response contracts unless a documented compatibility adapter is required.
2. Preserve authentication, Master Admin checks, granular permissions, ownership checks, rate limits, validation, audit events and error semantics.
3. Use the assigned Sequelize database adapters/repositories; do not introduce new SQLite-primary dependencies.
4. Keep SQLite secondary/backup only. A failed external database connection must not prevent unrelated application modules from starting.
5. Keep the legacy backend operational while the new implementation is built and tested in parallel.
6. Migrate and test one API family at a time. Update this document with exact endpoints, target files, tests and status.
7. No destructive schema/data changes, legacy removal, or production cutover without explicit user approval.

## First migration sequence

1. Finish the complete endpoint-level inventory for `/api/auth` and `/api/admin`.
2. Close identity/session API parity (registration policy, sessions, revoke-others).
3. Migrate admin user/workspace operations using the Neon Sequelize models.
4. Continue through AI/chat, approvals, settings, provider registry, storage, database providers/migration and utilities.
5. Connect and enhance the matching frontend pages after their backend API contracts are implemented and tested.
