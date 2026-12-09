# Managed Provider and Model API

All routes are mounted under `/api/admin/provider-management/models` and require an authenticated Master Admin session.

## Existing Prisma tables

- `ai_providers`: provider records and encrypted credential columns.
- `ai_models`: model records, provider association, enabled state and last-test metadata.
- `ai_model_test_logs`: persisted provider connection test history.

The Sequelize registration in `infrastructure/registerAIModelManagementModels.js` only defines models and associations. It does not run `sync`, create tables, alter schemas or delete data.

## Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/providers` | List persisted providers without credential columns |
| POST | `/providers` | Create a disabled provider record |
| PATCH | `/providers/:providerId` | Update provider metadata |
| GET | `/` | List persisted models with pagination and filters |
| POST | `/` | Create a model (disabled by default) |
| PATCH | `/:modelId` | Update model metadata/configuration |
| PATCH | `/:modelId/enabled` | Change the model enabled flag |
| GET | `/:modelId/test-logs` | Read the latest persisted test records |

List query parameters: `providerId`, `enabled=true|false`, `search`, `page` and `limit` (maximum 100).

## Safety rules

- Provider credentials are never accepted by these metadata endpoints.
- Encrypted credential fields, IVs and authentication tags are never serialized in API responses.
- Model configuration rejects credential-like keys (API keys, secrets, tokens, passwords and authorization fields); legacy values are redacted on output.
- Provider base URLs must use HTTPS.
- Duplicate provider slugs and duplicate model keys within a provider return HTTP 409.
- New provider/model records start disabled. No provider is automatically activated.
- Model records are never hard-deleted through this API.
- Provider connection tests persist a safe summary to `ai_model_test_logs` when a matching managed provider/model record exists. Provider testing remains available if optional history persistence is unavailable.
- Runtime adapter catalogue entries are separate from persisted managed model records.

## Known boundary

The `search` filter currently reads the provider/status-matched rows and filters them in application memory before pagination. If the catalogue grows substantially, move this filter and count to SQL while retaining the same response contract.
