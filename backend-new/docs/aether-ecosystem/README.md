# Aether Ecosystem

This directory is the single discovery and tracking entry point for everything Aether needs to operate, perform tasks, learn, and evolve.

It is an **inventory and lifecycle index**, not a replacement for implementation code or runtime configuration. Existing code stays in its current modules and setup locations; each catalog entry must link to its real implementation, tests, documentation, and configuration location.

## Mission

Support Aether's mission: **Human knowledge, skills, capabilities, and development.**

Aether should identify what a task needs, reuse available resources, identify gaps, request missing resources from Admin, and complete the required ability with evidence. Do not mark an item complete merely because it is listed, planned, or has a prompt.

## Canonical locations

- This directory: ecosystem taxonomy, inventory, lifecycle, dependencies, and completion evidence.
- `../src/modules/`: application/domain/API implementation.
- `../external-setups/`: provider/model and external integration setup implementations.
- `../tests/`: automated verification.
- `../docs/`: technical documentation and operational guides.
- Admin-managed runtime catalogs and task assignments remain in their existing modules; this index does not create a second runtime database.

## Ecosystem categories

Every item must have one primary category. Add secondary tags when it spans multiple areas.

| ID | Category | Includes | Typical examples |
|---|---|---|---|
| AE-01 | Main AI & Core Runtime | Main AI identity/configuration, orchestration, prompt construction, routing, fallback policy, context handling | Main AI service, model-independent core utilities |
| AE-02 | AI Providers | Provider adapters, authentication, quotas, health, usage, routing support | Anthropic, Google, OpenAI, Groq |
| AE-03 | AI Models | Model-specific capabilities, limits, pricing, context windows, structured output, vision/audio support | Chat, reasoning, coding, embedding, vision models |
| AE-04 | Abilities & Functionalities | User-facing and internal capabilities Aether must perform | Text understanding, research, coding, planning, translation |
| AE-05 | Utilities | Reusable deterministic operations | PDF parsing, OCR, file conversion, compression, validation |
| AE-06 | Tools & Integrations | Callable tools, connectors, execution adapters | Browser, GitHub, database, email, calendar |
| AE-07 | Libraries & Packages | Third-party and internal software dependencies | npm packages, Python packages, SDKs |
| AE-08 | APIs & External Services | Remote APIs and service contracts | Search APIs, storage APIs, speech APIs |
| AE-09 | Input & Output Systems | Input understanding and output generation/delivery | Text, voice, documents, spreadsheets, images, audio, video |
| AE-10 | Data, Knowledge & Learning | Knowledge sources, datasets, extraction, evaluation and learning signals | Documentation, manuals, datasets; Knowledge Store remains a separately planned capability |
| AE-11 | Storage & Data Infrastructure | Files, databases, caches, queues, indexes and backups where approved | Supabase, filesystem/object storage |
| AE-12 | Compute & Hosting Infrastructure | Runtime, CPU/GPU, memory, network, deployment and monitoring | Node runtime, servers, containers |
| AE-13 | Security, Identity & Permissions | Secrets, access control, approval, isolation, audit and safety controls | Credential resolver, permissions, approval gates |
| AE-14 | Configuration & Setup | Installation, environment variables, setup scripts, provisioning and operational configuration | Provider setup, model setup, environment configuration |
| AE-15 | Testing, Evaluation & Quality | Unit/integration/e2e tests, benchmarks, quality gates and regression suites | Provider smoke tests, ability evaluations |
| AE-16 | Documentation & Standards | Contracts, architecture, runbooks, compatibility and development standards | Ability specifications, resource guides |

## Item lifecycle

Use these states consistently:

1. `DISCOVERED` — identified as potentially needed; not yet assessed.
2. `REQUIREMENTS_DEFINED` — purpose, acceptance criteria, constraints and dependencies documented.
3. `NEEDS_USER_INPUT` — a decision, account, key, subscription, hardware, budget or permission must be supplied by the project owner.
4. `RESOURCE_REQUESTED` — missing resource request raised for Admin; request may be cancelled or marked done.
5. `AVAILABLE` — resource is accessible and permitted for the intended use.
6. `IN_DEVELOPMENT` — implementation is underway.
7. `TESTING` — implementation exists and is being verified.
8. `COMPLETE` — acceptance criteria pass, tests/evidence and documentation exist, and integration is confirmed.
9. `BLOCKED` — a dependency, safety, licensing, cost, access or technical issue prevents progress.
10. `DEPRECATED` — no longer recommended; replacement and migration path documented where relevant.

A resource being `AVAILABLE` does not mean an ability using it is `COMPLETE`. A provider/model being configured does not prove its real capability works. Record the evidence.

## Required record fields

Every catalog item must record:

- Stable ID and name
- Primary category and optional secondary tags
- What it does and why Aether needs it
- Kind: resource, ability, integration, infrastructure, standard, or other
- Status from the lifecycle above
- Owner/action needed: Aether development, project owner, or Admin
- Dependencies and compatible items
- Cost/licensing/security/privacy considerations
- Existing project location (or explicitly `not implemented`)
- Setup/configuration location (if applicable)
- Tests and verification evidence
- Documentation location
- Acceptance criteria and completion date/version

Never put API keys, passwords, tokens, private customer data or other secrets in this catalog.

## Project-owner input rule

When an item requires a decision or something only the project owner can provide, Aether must present a concise request explaining:
- exactly what is needed;
- why it is needed and which capability/task depends on it;
- acceptable alternatives;
- expected cost or subscription implications when known;
- whether it is optional or blocking.

Do not assume the owner has approved a purchase, account creation, external sharing, deployment, or destructive change. Wait for explicit approval where required.

## Resource request rule

If a required resource is missing, create a Resource Collection Request for Admin using the existing resource-request flow. Keep the simple request lifecycle: `PENDING`, `DONE`, or `CANCELLED`. Do not invent a separate verification workflow. Admin completion does not automatically assign a resource to every task; task-specific assignment and permission checks still apply.

## Development completion rule

Develop each ability/resource through:

**Define → Develop → Test → Document → Store**

An item is complete only when:
- its requirements and acceptance criteria are clear;
- implementation exists in the correct project module/setup location;
- tests cover normal, failure, boundary and security-relevant behavior;
- integration with Aether's task flow is demonstrated where applicable;
- documentation and usage/configuration guidance exist;
- version and evidence are recorded here.

## Initial inventory policy

Do not label the whole ecosystem complete. Start by discovering and linking existing project capabilities. Mark unknown items `DISCOVERED` or `BLOCKED`, not complete. Do not duplicate existing provider management, task resource catalogs, ability modules, or configuration stores with a second source of truth.

## Catalog files

- `README.md` — this taxonomy, lifecycle and governance index.
- `CATALOG.md` — item-by-item inventory and current status.
- `ITEM_TEMPLATE.md` — standard template for adding a new item.
- `ROADMAP.md` — ordered development queue and dependencies.
- `DECISIONS.md` — owner decisions, approved constraints and changes.

Update the catalog and roadmap as work progresses. Link to implementation files rather than copying source code into this directory.
