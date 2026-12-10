# Provider Registry API

All routes are mounted at `/api/v1/provider-registry` and require an authenticated Master Admin.

## Endpoints

- `GET /` — list provider records.
  - `search`: case-insensitive match across name, slug, company, type and description.
  - `providerType`: optional exact provider type filter.
  - `lifecycleStatus`: optional lifecycle filter.
  - `page`: one-based page number (default 1).
  - `limit`: page size (default 20, maximum 100).
  - Response metadata includes total, page, limit, pages and previous/next flags.
- `GET /:providerId` — read one provider.
- `POST /` — create a provider in `REVIEW`; does not activate it.
- `PATCH /:providerId` — update provider metadata.
- `POST /:providerId/register-managed` — register a provider in Managed AI Providers only when its runtime adapter is installed. The operation is transactional and idempotent; a new managed provider is created disabled with no credentials or default model, and the registry record is linked through `legacy_provider_id`.
- `POST /regenerate/preview` — create an AI-generated proposal owned by the requesting admin.
- `POST /regenerate/:previewId/apply` — apply a preview transactionally; provider records remain in `REVIEW`.

## Validation and safety

- Provider names, slugs, types and HTTPS URLs are validated.
- Slugs are unique across all records, including soft-deleted/archived rows, to avoid unique-index conflicts.
- AI proposals are marked `UNVERIFIED` and are never auto-activated. Discovery previews and provider read APIs also include a read-only `runtimeAdapter` diagnostic: `ADAPTER_INSTALLED`, `ADAPTER_NOT_INSTALLED`, `NOT_CHECKED`, or `CHECK_UNAVAILABLE`, plus adapter model count and capabilities when available. This is based on the installed runtime registry; it does not install adapters or activate providers.
- Managed registration is a separate explicit Master Admin action. It is rejected unless the runtime adapter is installed, creates no model rows, never copies credentials, and leaves a new managed provider disabled. Existing managed provider configuration is preserved on repeat requests.
- API responses use an explicit safe projection; no credential values are stored or returned by this module.
- The list currently filters the bounded provider catalogue in application memory. If the registry grows substantially, move filters/count/pagination into SQL while preserving the response contract.
