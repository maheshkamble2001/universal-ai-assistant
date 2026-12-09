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

## Safety

- AI discovery creates reviewable proposals; it must not activate providers.
- User-created records must be validated and deduplicated.
- Credentials must use the existing encryption facilities and must never be returned by read APIs.
- Provider activation remains a protected Master Admin operation.
