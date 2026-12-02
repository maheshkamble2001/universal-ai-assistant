# Management-wise Multi-Database Migration Architecture

## Status

- Design stage only. No runtime database routing or data migration is implemented by this document.
- Current runtime remains SQLite at `backend/data/universal-ai-assistant.sqlite` unless `UNIVERSAL_AI_ASSISTANT_DB_PATH` overrides it.
- SQLite remains the existing source/backup and must not be modified or retired during planning.
- This mapping is based on the repository schema initializers and Sequelize model relationships inspected on `architecture-improvement`. A live inventory report is still required to verify actual tables, row counts, indexes, and foreign-key health.

## Goals and invariants

1. Give every business table exactly one owning database/domain.
2. Keep tables with strong internal relationships together.
3. Preserve existing primary-key values during migration wherever possible.
4. Do not copy the complete `users` table into every domain database.
5. Replace cross-database SQL foreign keys with validated application-level references and stable IDs.
6. Migrate only required reference projections/snapshots when a domain needs historical or display data without a live cross-database join.
7. Keep all existing data, auth, encryption, approval, audit, and application behavior intact until a separately approved cutover.
8. Every migration must be resumable, idempotent, checksummed, auditable, and verified before any source retirement.

## Proposed ownership map

| Domain database | Owning tables | Cross-domain references / notes |
|---|---|---|
| Identity DB | `users`, `roles`, `permissions`, `role_permissions`, `auth_sessions` | Canonical user and role identity. This is the source of truth for user IDs and account status. |
| Workspace DB | `workspaces`, `workspace_members` | `owner_user_id` and `user_id` refer to Identity DB IDs. Keep workspace membership and workspace ownership together. |
| AI Configuration DB | `ai_providers`, `ai_models`, `ai_model_test_logs`, `ai_profiles` | Provider/model/profile relationships remain local. `created_by`, `tested_by`, `workspace_id` refer to Identity/Workspace domains. |
| Chat DB | `conversations`, `messages` | `messages.conversation_id` remains a local FK. `conversations.user_id` and `profile_id` become external references to Identity/AI Configuration. Preserve profile/provider/model context needed to render historical conversations, using an explicit snapshot if runtime joins require it. |
| Knowledge DB | `knowledge_documents`, `knowledge_document_versions`, `knowledge_chunks`, `knowledge_chunk_embeddings` | Internal document/version/chunk/embedding FKs remain local. `created_by` and `reviewed_by` refer to Identity DB. |
| Provider Registry DB | `provider_registry`, `provider_registry_versions`, `provider_version_details`, `provider_version_details_history`, `provider_registry_references`, `provider_registry_regeneration_runs` | All registry/version/detail relationships remain local. User IDs refer to Identity DB. `legacy_provider_id` refers to AI Configuration DB and needs an explicit external-reference validation strategy. |
| AI Evaluation DB | `ai_evaluation_datasets`, `ai_evaluation_cases`, `ai_evaluation_runs`, `ai_evaluation_results` | Dataset/case/run/result relationships remain local. `provider_id` and `created_by` are external references to AI Configuration and Identity. Keep provider/model name snapshots already stored on runs. |
| Approval DB | `approval_requests`, `approval_events` | Request/event relationship remains local. Actor/requester identifiers are currently polymorphic strings, so preserve type and ID exactly. |
| Settings DB | `admin_settings`, `user_settings`, `user_settings_history` | User IDs refer to Identity DB. Note: notification retention currently reads `admin_settings`; consuming service must use a settings service/API after separation. |
| Audit & Operations DB | `audit_logs`, `ai_request_events`, `system_diagnostic_events` | User IDs and AI profile IDs become external references. Audit/diagnostic/request records should retain immutable actor/provider/model snapshots where useful. |
| Feature Registry DB | `feature_registry` | `created_by` refers to Identity DB. This is a small, mostly independent catalogue. It may be co-located with Settings DB if operational overhead outweighs isolation; table ownership must still be singular. |
| Storage DB | `storage_provider_accounts`, `storage_allocation_buckets`, `storage_usage_snapshots` | Provider-account/bucket/snapshot relationships remain local. |
| Grounding Reports & Notifications DB | `grounding_report_schedules`, `grounding_report_runs`, `admin_notifications`, `admin_notification_outbox`, `admin_notification_preferences` | Schedule/run and outbox/notification relationships remain local. User IDs refer to Identity DB. Current report generation queries `audit_logs`; this must be replaced with an explicit audit query/service or a purpose-built reporting projection before separation. |

## Cross-domain relationship rules

### Identity references

- Identity DB owns user records, role records, permissions, and sessions.
- Other databases store the same stable `user_id` value as an external identifier, not a copied user row or SQL FK.
- When a domain needs user display information, call the Identity service or maintain a limited, rebuildable user projection containing only approved display fields.
- Never copy password hashes, session secrets, or encrypted credentials into domain databases.

### AI profile and chat relationship

- AI Configuration DB owns `ai_profiles`; Chat DB owns `conversations` and `messages`.
- `conversations.profile_id` remains the stable profile ID but is not a cross-database SQL FK.
- Chat creation/profile selection must validate that the profile exists and is enabled through the AI Configuration service.
- Store a versioned conversation profile snapshot (provider/model/display configuration required for historical rendering) if a live profile lookup would make old conversations unstable.
- Do not duplicate the full `ai_profiles` table into Chat DB.

### Workspace and AI profile relationship

- Workspace DB owns workspace IDs; AI Configuration DB stores `ai_profiles.workspace_id` as an external reference.
- AI profile create/update must validate workspace existence and access through Workspace/Identity services.
- Preserve existing workspace IDs during migration.

### Provider registry and legacy AI provider relationship

- Provider Registry DB owns the new provider catalogue and version/detail records.
- AI Configuration DB continues to own legacy `ai_providers`.
- `provider_registry.legacy_provider_id` becomes an external reference. Before cutover, verify every non-null legacy ID resolves and record unresolved IDs for manual review; do not silently null them.

### AI evaluation provider relationship

- AI Evaluation DB owns evaluation datasets, cases, runs, and results.
- `provider_id` is an external AI Configuration reference. Existing `provider_name` and `model_name` snapshots on runs must be preserved for historical evaluation display.

### Grounding report and audit relationship

- Grounding report generation currently reads `audit_logs` directly.
- Before separating these databases, introduce an explicit read interface or a durable reporting projection/event feed. Do not implement cross-database joins or assume a transaction can span providers.
- Notification delivery must remain idempotent using the existing `event_key` uniqueness behavior.

## Migration metadata

The current code creates a shared `app_schema_migrations` table from several schema initializers (Approval, AI Operations, Diagnostics, AI Evaluation, Knowledge). It must not be copied as ordinary business data into every destination unchanged.

- Each destination database needs its own migration ledger (for example, `schema_migrations`) with domain-scoped migration identifiers.
- Keep a separate central migration-run ledger for orchestration, source/destination checkpoints, checksums, row counts, and approval references.
- Migration metadata must not be confused with application business records.

## Important implementation constraints found in current code

1. Current runtime is still SQLite through `better-sqlite3`; Sequelize also points at the same SQLite file. This architecture document does not change either connection.
2. Schema initializers use SQLite-specific APIs and SQL (`db.exec`, `db.prepare`, `db.transaction`, `PRAGMA`, `INSERT OR IGNORE`, `AUTOINCREMENT`). They cannot be pointed directly at PostgreSQL without domain-specific PostgreSQL migrations/adapters.
3. The current migration explorer is read-only for SQLite and only exposes limited approved PostgreSQL table DDL operations. It is not yet a data migration engine.
4. Existing PostgreSQL adapter availability does not mean the application has switched its runtime data ownership.
5. The existing approval and audit services are SQLite-backed today; migration orchestration must preserve the Master Admin approval gate and durable audit trail.
6. Cross-database operations cannot rely on foreign keys or a single ACID transaction. Use outbox/saga-style orchestration, retries, reconciliation, and explicit partial-failure states.

## Safe migration sequence (not yet executed)

1. Capture a read-only live SQLite inventory: table names, row counts, columns, PKs, FKs, indexes, and `foreign_key_check`.
2. Reconcile the live inventory against this ownership map; identify tables not covered here and any schema drift.
3. Build a dependency/reference manifest and validate every source FK and external reference.
4. Provision destination databases and create PostgreSQL-native schemas without switching application reads/writes.
5. Run a dry-run migration plan and obtain Master Admin approval for the exact plan/hash.
6. Copy data in dependency-aware batches, preserving IDs and recording per-table counts/checksums.
7. Validate row counts, checksums, nullability, uniqueness, and referential integrity (including application-level external references).
8. Run shadow reads and compare outputs without changing the active source of truth.
9. Plan a controlled write freeze or dual-write/outbox strategy; rehearse rollback and partial-failure recovery.
10. Switch one domain at a time only after explicit approval and successful verification.
11. Retain SQLite unchanged as rollback/backup until the retention and recovery window is explicitly approved.

## Open verification items

- Obtain the actual local SQLite inventory report; repository source alone cannot reveal live row counts or runtime-only tables.
- Verify the current PostgreSQL adapter capabilities and connection health per target.
- Inspect all services that perform SQL joins across the proposed domain boundaries, especially chat/profile, workspace/profile, provider registry/legacy provider, evaluation/provider, grounding reports/audit, and notification/settings.
- Review approval service signatures and failure semantics before connecting migration orchestration to them.
- Decide whether Feature Registry belongs in its own DB or co-locates with Settings DB; either choice must preserve one owner per table.

## Read-only inventory command

From the `backend` directory:

```bash
node src/database/scripts/inspectMigrationInventory.js > migration-inventory.json
```

The script opens the configured SQLite file in read-only mode and emits row counts, columns, foreign keys, indexes, and a foreign-key check. Share the generated report for live-data reconciliation. Do not run any migration command at this stage.
