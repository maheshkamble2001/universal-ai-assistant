# Aether AI and Master Admin Experience Boundaries

## Purpose

Aether AI and Master Admin are two independently designed product experiences. Their workflows may exchange requests, events, results and shared platform capabilities, but their visual design, navigation, interaction patterns and user journeys remain independently owned.

**Core rule: workflows may connect; experiences do not have to merge.**

## Ownership model

The code-managed workflow ownership registry uses exactly three values:

- `AETHER_AI`: capabilities whose primary responsibility is helping the user understand, plan, create, execute, learn and evolve.
- `MASTER_ADMIN`: capabilities whose primary responsibility is configuring, governing, securing, monitoring and operating the platform.
- `SHARED`: a real capability or contract used by both experiences, such as identity, resource requests, evaluation evidence or a shared runtime service.

`SHARED` does not mean shared screens, shared navigation, or a combined UI. Each experience owns its own presentation and may consume the same backend capability through an explicit contract.

## Cross-experience interaction

A cross-boundary flow must be represented as a dependency or request/response contract, not by embedding one experience's UI inside the other.

Example: Aether AI resolves a task requirement and finds a resource unavailable. It creates a resource collection request with a stable request ID. Master Admin reviews and provisions the requested resource in its own workspace. The request status and resource identity are then available to Aether AI, which can re-evaluate readiness and continue. The two user journeys remain separate.

## Mapping contract

- `aetherExperienceOwnership.js` is the explicit owner registry for the 53 workflow IDs.
- `aetherProjectMap.js` attaches owner metadata to workflow entities for architecture inspection.
- Project Mapping remains a static, code-managed architecture view; it does not read operational records or become an AFIO runtime engine.
- The Project Mapping owner filter filters workflow nodes only. It does not imply that all API, component or infrastructure entities have an owner.
- Unknown or newly added workflow IDs must be added to the ownership registry; ownership must not silently default from URL paths.
- Ownership changes require a reviewed source change and should be reflected in impact analysis/documentation.

## Backend boundary

Use backend services where persistence, authorization, secure processing, shared state, integrations or auditability require them. Keep presentation, navigation, motion and transient interaction state in the frontend. Reuse existing APIs and storage; this ownership model does not require a new database table or migration.

## Safety and release

This registry describes architecture ownership, not live operational health or implementation evidence. It does not authorize autonomous source-code changes or production deployment. Production deployment remains manually controlled.
