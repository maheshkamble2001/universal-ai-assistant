# Database Management Module

This module is the feature boundary for named database connections, provider adapters,
health checks, SQLite fallback policy, backups, restores, and synchronization.

## Current-project compatibility

The existing application currently has:
- The application SQLite database in `src/config/database.js` (better-sqlite3).
- Lazy named PostgreSQL connections in `src/database/config/databaseConnections.js`.
- Existing provider-specific PostgreSQL adapters and health/migration routes in
  `src/modules/database-providers/`.

Those existing modules remain untouched. This module is an additive orchestration
boundary. Existing adapters should be moved or wrapped here only after parity tests
are in place. Do not create a second SQLite file or silently change the application's
current database.

## Planned module layout

- `domain/`: supported database types, connection metadata, and domain errors.
- `application/`: connection registry/manager, health checks, routing, failover policy.
- `infrastructure/adapters/`: MySQL, MariaDB, PostgreSQL, SQL Server, and SQLite adapters.
- `infrastructure/persistence/`: encrypted connection definitions and operational metadata.
- `api/`: Master-Admin-only routes for add, edit, test, enable, disable, and remove.
- `backup/`: SQLite backup snapshots, restore, integrity checks, and retention.
- `sync/`: checkpoints, outbox, conflict detection, and retryable synchronization.
- `monitoring/`: health state, latency, failure counters, and recovery events.
- `tests/`: unit, adapter contract, integration, and failover tests.

## Non-negotiable runtime rules

1. A remote database being absent or unreachable must not prevent application startup.
2. Each named connection is isolated; one connection failure must not close other pools.
3. SQLite is the local fallback/backup store. It must be healthy and sufficiently
   synchronized before it can serve a fallback read.
4. A connection failure alone does not make arbitrary SQL portable to SQLite.
   Application repositories must use logical operations and explicit fallback routes.
5. Reads may fall back only when the required replica data is present and fresh enough.
6. Writes must never be blindly replayed. They require an idempotency key, a durable
   outbox record, and conflict-aware synchronization.
7. Credentials must be encrypted at rest and never returned by API responses or logs.
8. Removing a connection must not delete its remote database or backup data.
9. No schema migration, restore, or destructive database operation runs automatically
   during application startup.
10. Startup and shutdown use best-effort connection handling and graceful cleanup.

The connection manager contract, explicit SQLite failover policy, and first SQL adapter
implementations are now present. Adapter tests use injected/fake connections and do not
contact live database servers. The adapters are not yet wired into application startup;
connection persistence/encryption, Master Admin APIs, real SQLite replication, outbox
synchronization, backup/restore workflows, and production failover remain future steps.
