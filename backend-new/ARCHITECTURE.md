# Backend-new architecture
`backend/` remains active and untouched. `backend-new/` is a parallel Feature-based Modular Monolith + Adapter Pattern implementation. No runtime cutover or live-data migration without explicit approval. Node baseline >=20.9.0.
## Structure
- `src/app`: composition root, module catalog and routes
- `src/core`: config, DI, errors, HTTP, middleware, security, logging
- `src/modules/<feature>/{api,application,domain,infrastructure}`: feature-owned layers
- `src/shared`: stable contracts, events and types
- `src/database`: compatibility models/schema until each module owns repositories
- `tests/{unit,integration,architecture}`; `scripts/{diagnostics,migrations}`
## Dependency rules
API -> application -> domain. Infrastructure implements domain ports and is wired only in the composition root. Domain is framework-independent. Cross-module communication uses public contracts/events; never import sibling private paths.
## Module ownership
identity: users/auth/sessions; authorization: roles/permissions; approvals: Master Admin approval gates; ai: provider-neutral orchestration; provider-registry: provider/version/setup catalogue; conversations: chat history/profile binding; knowledge: documents/chunks/embeddings; storage: provider accounts/allocations; notifications: preferences/outbox; settings: admin/user settings; audit: append-only history; automation: schedules/autonomy; database-management: connections/migrations/backups/monitoring.
## Invariants
Preserve MASTER_ADMIN id 1 and USER id 2; USER cannot access admin operations. Protected operations require server-side Master Admin approval. Preserve existing JWT/session semantics. Existing model/schema definitions remain authoritative until parity-tested module migration. No startup schema sync, destructive DDL or automatic live migration. Cross-database IDs remain scalar; do not create cross-connection ORM associations. Never log passwords, tokens, API keys, session keys, plaintext payloads or database URLs.
## Transport encryption
Only `ENCRYPTION_ENABLED=true|false` toggles JSON payload encryption. HTTPS remains mandatory. Current handshake/session implementation is a foundation, not production-ready E2E; client SDK, authenticated session binding, rate limiting and E2E tests remain required.
## Migration process
Inventory -> API/data contract -> domain ports -> adapters -> implementation -> parity tests -> security review. Migrate one feature at a time. Retain old implementation until parity and explicit cutover approval.
