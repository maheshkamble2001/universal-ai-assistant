# Provider Management

Provider Management is a dedicated modular area for managing provider metadata and its lifecycle. Provider names and records remain dynamic; this catalogue describes application management modules, not a hardcoded list of AI vendors.

## Module boundaries

- Dashboard
- Provider Registry
- AI Provider Discovery
- Manual Provider Management
- Categories
- Models
- SDK Management
- API Configuration
- Credentials
- Adapters
- Setup
- Testing
- Health
- Versions
- Activation
- Activity & Audit

## Current foundation

The API currently exposes the management module catalogue at:

- `GET /api/v1/admin/provider-management/modules`
- `GET /api/v1/admin/provider-management/modules/:moduleId`

Both endpoints require authentication and Master Admin access. The catalogue marks each area as `existing`, `foundation`, or `planned`; it does not claim that every workflow is implemented.

Provider records/models remain in the existing Prisma PostgreSQL model registry. Do not create duplicate provider tables or alter schemas as part of this UI/module scaffold. Runtime adapters and existing Gemini/Groq integrations remain separate from provider metadata.

### Encrypted provider credentials

The managed provider API now exposes Master Admin-only credential operations under `/api/v1/admin/provider-management/models/providers/:providerId/credentials`:

- `GET` returns configured status and metadata only.
- `PUT` accepts `{ "apiKey": "..." }`, encrypts it with AES-256-GCM, and stores ciphertext, IV, and authentication tag in the existing `ai_providers` columns.
- `DELETE` clears the encrypted credential columns.

Credential encryption uses the server-only 32-byte `ENCRYPTION_KEY` (64 hex characters or canonical 43-character base64url). This key is required for credential writes even when transport encryption is disabled. The key must remain stable and backed up securely; losing it makes stored credentials unrecoverable. Credentials are never returned by these endpoints.

### Separate organization reporting credentials

OpenAI and Anthropic reporting credentials have their own encrypted storage table, `ai_provider_reporting_credentials`; they do not share or overwrite the inference key columns in `ai_providers`. Master Admin manages them in the Provider Integration screen. The API is mounted under the existing Master Admin-only managed-model router:

- `GET /api/v1/admin/provider-management/models/reporting-credentials/:providerSlug`
- `PUT /api/v1/admin/provider-management/models/reporting-credentials/:providerSlug` with `{ "apiKey": "..." }`
- `DELETE /api/v1/admin/provider-management/models/reporting-credentials/:providerSlug`

Before enabling this feature, apply `src/modules/provider-management/migrations/001_create_ai_provider_reporting_credentials.sql` to the Prisma PostgreSQL database. This migration is deliberately not run automatically and does not alter existing tables or data. Credential writes require the stable server-only `ENCRYPTION_KEY` and Supabase audit storage; they fail closed if audit storage is unavailable. Database-stored reporting credentials take precedence over `OPENAI_ADMIN_API_KEY` / `ANTHROPIC_ADMIN_API_KEY` environment fallbacks. Keys are never returned by read APIs or written to audit metadata.

### Provider account usage and quota reporting

The Master Admin-only endpoint `GET /api/v1/admin/provider-management/models/quota-summary` reports provider-owned account data where a documented reporting interface exists:

- DeepSeek: live account balance from its balance endpoint, using the managed encrypted inference credential.
- OpenAI: organization cost totals using the separate encrypted reporting credential (or `OPENAI_ADMIN_API_KEY` fallback).
- Anthropic: organization message-token usage using the separate encrypted reporting credential (or `ANTHROPIC_ADMIN_API_KEY` fallback).
- Groq: latest request/token rate-limit counters captured from real inference response headers and retained in Redis.
- Gemini: reports that Google Cloud Monitoring/quota access is required; an API key alone is not treated as account quota access.
- NVIDIA NIM and unregistered custom providers: explicitly reported as unsupported rather than estimated.

OpenAI and Anthropic reporting keys are separate from inference keys and are never used to execute model requests. Keep them server-side only, grant the minimum organization reporting permissions, and do not add them to frontend environment variables. If absent, the API reports `ADMIN_CREDENTIAL_NOT_CONFIGURED`; it does not silently reuse an inference key. The quota endpoint accepts `?days=7`, `?days=14`, or `?days=30` (values are clamped to 1–30 days). The Provider Health panel exposes these reporting windows. OpenAI and Anthropic reports follow provider pagination cursors, aggregate all returned pages, and enforce a bounded page limit; if the cap is reached while more pages remain, the response marks `paginationIncomplete`. The response includes `reportPeriod`, `periodDays`, and page metadata. The quota panel distinguishes reported account costs/usage from local request telemetry, which is not a billing estimate.

## Safety

- AI discovery creates reviewable proposals; it must not activate providers.
- User-created records must be validated and deduplicated.
- Credentials must use the existing encryption facilities and must never be returned by read APIs.
- Provider activation remains a protected Master Admin operation.

### Runtime adapter credential resolution

The provider registry now resolves encrypted managed credentials at first use for Google Gemini, Groq, OpenAI, DeepSeek, Anthropic, and NVIDIA NIM. A stored database credential takes precedence over the corresponding environment variable; environment variables remain a compatibility fallback when no database credential is stored. Decryption failures are surfaced rather than silently falling back to a different key. Most provider adapters cache keys only in their in-process client instance after successful resolution; those adapters require a backend restart after rotation. Anthropic's adapter re-resolves its credential and refreshes its client when the key changes, so Main AI Claude Haiku 5.5 picks up rotations on the next request without a restart.

Main AI Claude Haiku 5.5 now uses the same managed credential resolver. The encrypted `anthropic` provider credential takes precedence; `ANTHROPIC_API_KEY` remains the compatibility fallback. The Main AI status endpoint resolves and reports only the credential source (`database` or the environment variable name), never the key. If a stored credential cannot be decrypted, Main AI fails closed and does not fall back to an environment key. Credential presence shown by the generic provider catalogue may still reflect environment metadata; the dedicated credential status endpoint is authoritative for managed credentials.


### Provider and model activation for AI routing

Provider activation is controlled by the Master Admin-only endpoint:

- `PATCH /api/v1/admin/provider-management/models/providers/:providerId/enabled`
- Body: `{ "enabled": true }` or `{ "enabled": false }`

A model must also be enabled through `PATCH /api/v1/admin/provider-management/models/:modelId/enabled`. Automatic AI routing accepts a provider/model only when the provider is enabled, the model is enabled, and its latest connection test status is `passed`. The runtime-mapping summary also returns the installed adapter inventory (provider ID/name/category, credential-configured flag, runtime model count, supported capabilities, and whether a managed provider record exists). This makes installed-but-not-yet-managed adapters visible without creating database records or activating providers. Newly created provider/model records remain disabled by default. The Main AI's pinned Claude route remains independent of supporting-provider activation.


### Provider activation audit history

Provider activation/deactivation writes an immutable event to the existing Supabase `audit_logs` table (`entity_type=AI_PROVIDER`). Events include the acting user ID, provider ID/slug, action, previous state, new state and timestamp. No credential values are included. If Supabase audit storage is unavailable or the audit insert fails, the provider state change is rejected/rolled back; the API returns a 503 rather than silently changing activation without an audit trail. This integration only registers a Sequelize model and does not create or alter database schema.

## Runtime model catalogue synchronization

Master Admin can explicitly synchronize the installed runtime adapter catalogue into Managed AI Models with:

- `POST /admin/provider-management/models/providers/:providerId/sync-runtime-models`
- The provider slug must exactly match an installed runtime adapter ID.
- Missing model records are created transactionally with runtime metadata (model ID, capability, modality, tier and catalogue status).
- Existing provider/model keys are skipped without overwriting their configuration, enabled state or test history.
- Newly created models remain disabled and untested. Synchronization does not create credentials, run connection tests, set defaults, or activate providers.
- The operation is limited to 200 catalogue entries per request and requires provider/model tables on the same transaction-capable Prisma connection.


## Model capability validation and connection testing

Master Admin can run a per-model runtime connection test:

- `POST /admin/provider-management/models/:modelId/test`
- The exact provider slug/model key must resolve in the installed runtime registry.
- When runtime metadata was imported during catalogue synchronization, managed capability and modality are compared with the current runtime catalogue. A mismatch is persisted as a failed test and blocks runtime eligibility.
- The adapter's `testModel` connection check runs only after capability compatibility passes.
- The managed model's `last_test_status`, `last_tested_at`, and `last_response_ms` are updated, and a safe result is appended to `ai_model_test_logs`.
- API keys, tokens, headers and provider response details are not returned or written to test logs.
- Runtime mapping reports `CAPABILITY_MISMATCH` and excludes incompatible models from Main AI eligible model resolution.
- A successful connection test does not enable a model or activate its provider. Those remain separate Master Admin actions.



### Runtime health circuit breaker

Automatic AI routing reads the existing `ai_model_test_logs` history for each selected managed provider/model. Three consecutive failed health checks open that candidate's circuit and the orchestrator skips its provider in `main`, `auto`, and `all` routing. A later successful health check resets the consecutive-failure count. After one configured provider-health interval without a fresh health result, the circuit becomes half-open and routing may try the provider again. The default interval is 15 minutes and is controlled by `PROVIDER_HEALTH_CHECK_INTERVAL_MS`.

Health-history read failures fail open (routing continues) so a temporary database read issue does not disable every provider. This uses the existing `ai_model_test_logs` and `ai_models` data; no migration or new table is required.
