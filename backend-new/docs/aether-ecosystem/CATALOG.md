# Aether Ecosystem Catalog

This is the central discovery index. It is intentionally an initial inventory, not a claim that every capability has been audited or completed. Update each row only after checking the current implementation.

## Status legend
- `DISCOVERED`: identified; detailed audit/requirements pending.
- `REQUIREMENTS_DEFINED`: acceptance criteria documented.
- `NEEDS_USER_INPUT`: project owner must provide a decision, account, key, budget or permission.
- `RESOURCE_REQUESTED`: Admin resource request exists.
- `AVAILABLE`: usable resource exists; not proof of dependent ability completion.
- `IN_DEVELOPMENT`: implementation underway.
- `TESTING`: verification underway.
- `COMPLETE`: acceptance criteria, tests, integration and docs verified.
- `BLOCKED`: dependency or constraint prevents progress.
- `DEPRECATED`: replaced or no longer supported.

## Initial category inventory

| ID | Category | Existing project area to audit/link | Initial status | Next action |
|---|---|---|---|---|
| AE-01 | Main AI & Core Runtime | `src/modules/ai/` | DISCOVERED | Inventory core runtime, prompt, routing and orchestration capabilities |
| AE-02 | AI Providers | `src/modules/provider-management/`, `external-setups/ai-providers/` | DISCOVERED | Enumerate adapters, credentials, health, usage and supported operations |
| AE-03 | AI Models | `src/modules/provider-management/`, `external-setups/ai-providers/*/models/` | DISCOVERED | Inventory each model's real capabilities, limits and verification evidence |
| AE-04 | Abilities & Functionalities | `src/modules/ai/application/create*Ability.js` | DISCOVERED | Audit every ability against its contract, tests and task-flow integration |
| AE-05 | Utilities | `src/modules/ai-utilities/` and other utility modules | DISCOVERED | Inventory reusable utilities and their supported operations |
| AE-06 | Tools & Integrations | `src/modules/task-collections/application/*ResourceAdapter.js` and connectors | DISCOVERED | Identify tool contracts, permissions and actual execution support |
| AE-07 | Libraries & Packages | `package.json`, lockfiles and package manifests | DISCOVERED | Map dependencies to features, licenses, security and maintenance status |
| AE-08 | APIs & External Services | API modules and external adapters | DISCOVERED | Inventory endpoints/services, credentials, quotas and failure handling |
| AE-09 | Input & Output Systems | Chat, file processing and output delivery modules | DISCOVERED | Track text, voice, documents, code, data, images, audio, video and archives separately |
| AE-10 | Data, Knowledge & Learning | Knowledge acquisition and execution-learning abilities | DISCOVERED | Record current capabilities; keep Knowledge Store explicitly deferred until designed |
| AE-11 | Storage & Data Infrastructure | `src/modules/databases/`, file storage modules | DISCOVERED | Audit current Supabase/storage paths and approved retention/security rules |
| AE-12 | Compute & Hosting Infrastructure | Runtime, deployment and monitoring configuration | DISCOVERED | Record supported environments, resource limits and operational dependencies |
| AE-13 | Security, Identity & Permissions | Auth, approvals, credential and resource-sharing modules | DISCOVERED | Map authorization, secret handling, approval and isolation requirements |
| AE-14 | Configuration & Setup | `external-setups/`, env examples and setup scripts | DISCOVERED | Inventory setup steps without recording secret values |
| AE-15 | Testing, Evaluation & Quality | `tests/`, verification scripts and CI workflows | DISCOVERED | Map each catalog item to test/evidence and identify coverage gaps |
| AE-16 | Documentation & Standards | `docs/`, module READMEs and architecture documents | DISCOVERED | Link authoritative docs and identify missing operational guidance |

## Individual items

Add one row per independently usable item below. Use IDs such as `AE-02-001` for a provider adapter or `AE-05-001` for a utility. Use `ITEM_TEMPLATE.md` for detailed records.

| Item ID | Name | Category | Status | Implementation | Tests/evidence | Owner action |
|---|---|---|---|---|---|---|
| — | Detailed item audit not yet completed | — | DISCOVERED | — | — | Continue category-by-category audit |

## Rules
1. Never mark a category complete merely because its folder exists.
2. Never treat a model's marketing description as verified capability.
3. Link each item to its actual source, setup, tests and docs.
4. Record missing owner-supplied items as `NEEDS_USER_INPUT`; explain the exact request.
5. Record missing Admin-managed resources through the existing Resource Collection Request flow.
6. Do not create a parallel runtime catalog or duplicate existing DB source of truth.
