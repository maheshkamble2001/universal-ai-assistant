# Aether — Futuristic Product-Wide Redesign Blueprint

Status: Product-wide target design and implementation contract.
Branch: `architecture-improvement`

## 1. Vision

Redesign Aether as one coherent, modern, futuristic, AI-native product—not a collection of unrelated admin pages. The redesign covers the public/authentication experience, user workspace, Chat AI, task and activity management, AI/provider operations, knowledge, files, settings, security, approvals, reports, administration and AFIO.

This is an incremental replacement of the experience, not a blind rewrite of the application. Existing capabilities and data contracts remain the foundation while each feature is modernized and verified.

## 2. Product-wide design language

### Visual identity

- Primary identity: forest green / emerald with restrained luminous accents.
- Foundations: deep charcoal, warm white and neutral graphite/slate.
- Light and dark themes must both be first-class, not one theme recolored as an afterthought.
- Use semantic tokens for surfaces, text, borders, focus, selection, status and elevation.
- Use gradients sparingly for brand emphasis, AI activity and selected hero surfaces; avoid gradients on every card.
- Prefer clean typography, strong hierarchy, readable density and consistent spacing over visual clutter.
- Use one icon family consistently (existing Lucide React).
- Maintain a coherent design across desktop, tablet and mobile.

### Experience quality

- Futuristic means clear, responsive, intelligent and expressive—not neon overload, glass effects everywhere or constant motion.
- Each page has one primary responsibility, one clear primary action and contextual secondary actions.
- Complex workflows use dedicated pages or guided steps; short edits use modals; contextual inspection uses drawers.
- Tables, forms, graphs, timelines and AI conversations share consistent interaction and feedback patterns.
- Existing user design preferences and settings must be respected or migrated deliberately; do not silently discard user-configured layout, theme or navigation preferences.

## 3. Motion and interaction system

Use the existing `motion` dependency for React transitions. Introduce additional animation or graph libraries only when a concrete feature needs them and compatibility has been checked.

### Motion language

- Route changes: short fade/slide transitions with stable page context.
- Navigation: smooth sidebar collapse, submenu reveal and mobile drawer transitions.
- Cards and controls: restrained hover, press, focus and selection feedback.
- Drawers/modals: clear entrance/exit, focus management and safe dismissal.
- AI: purposeful streaming indicators, activity timeline, tool execution states and progress based on real events.
- Graphs: animated edge emphasis for selected/active relationships, with a calm static default.
- Lists: animate only local changes; avoid expensive per-row motion in large data sets.
- Progress: reflect real server/config/test events only. Never fabricate progress percentages or success.
- Skeletons: stable loading placeholders that minimize layout shifts.

### Accessibility and performance

- Respect `prefers-reduced-motion` and provide non-motion equivalents.
- Keep keyboard navigation, visible focus, semantic labels and contrast at WCAG-conscious levels.
- Never communicate status through color or animation alone.
- Avoid flashing, perpetual decorative animation, parallax and excessive blur.
- Profile large lists and graph canvases; use virtualization where necessary.
- Motion must not block input, cause layout jumps or obscure errors.

## 4. Product surfaces to modernize

### A. Entry and identity
- Login, session recovery and account entry.
- Clear Aether identity and accessible form states.
- Preserve exact authentication/session contracts and Master Admin verification.

### B. Main user workspace
- Modern dashboard with real activity and actionable shortcuts.
- Personal workspace, preferences, notifications and profile.
- Responsive navigation and consistent global search.

### C. Chat AI / AI workspace
- High-quality conversation layout, message actions and attachment handling.
- Streaming and retry states grounded in actual request lifecycle.
- Provider/model selection and execution context where supported.
- Preserve encrypted transport, attachment APIs, idempotency and existing message behavior.

### D. Human activity and task lifecycle
- Task collections, task management, planning, AI generation, execution, prompts, history and resource requests.
- Make the lifecycle visible end-to-end: draft → plan → resource resolution → execution → output review → completion.
- Resource requests must support all missing resource types and the agreed simple cancel/done actions.
- Preserve the Hybrid Policy: assigned resources first, main AI fallback according to policy, and no silent substitution for a user-selected unavailable provider/model.

### E. AI and provider management
- Providers, models, profiles, utilities, capabilities, routing, usage and health.
- Show real provider/model availability, configuration and test outcomes.
- Keep secrets masked and security-sensitive changes explicitly controlled.

### F. Knowledge and file experience
- Knowledge library, sources, processing, review, publishing, search, grounding, evaluation and history as focused workflows.
- File upload, preview, extraction, creation and conversion should expose supported operations and limits honestly.
- Show real processing stages, errors and evidence.

### G. Governance and operations
- Users, roles/permissions, workspaces, approvals, requests, security, audit, diagnostics, system operations, notifications and reports.
- Keep authorization enforced by backend APIs; hidden UI navigation is not a security boundary.
- Consequential operations require clear impact, confirmation and audit evidence.

### H. AFIO
- Project overview, flow hierarchy, relationship graph, module manager, flow detail studio, lifecycle tracking, verification evidence, versions and AI assistant.
- AFIO remains distinct from the existing static Project Mapping & Relationships architecture explorer.

## 5. Shared design system

Create and maintain reusable primitives and patterns rather than styling each page independently:

- Semantic theme tokens and typography scale.
- Buttons, icon buttons, inputs, selects, textareas, checkboxes and form field messages.
- Cards, panels, toolbars, page headers and breadcrumbs.
- Modal, drawer, popover, tabs and command/search surfaces.
- Tables, pagination, filters, empty states and skeletons.
- Status indicators, badges, alerts, toasts and confirmation patterns.
- Timelines, activity feeds, progress indicators and evidence panels.
- Graph canvas, nodes, edges, minimap and inspector.
- Responsive navigation shell and mobile patterns.

All shared components must support light/dark themes, keyboard access, loading/disabled/error states and reduced motion as appropriate.

## 6. Information architecture

Organize the product around user intent and workflow responsibility, not around a growing list of disconnected pages.

- Workspace: overview, personal workspace, activity and notifications.
- AI & Intelligence: Chat AI, AI profiles, providers/models, utilities/capabilities, evaluation and AI operations.
- Work & Execution: human activity, tasks, planning, execution, resource requests and history.
- Knowledge & Files: library, sources, processing, search, grounding and file operations.
- Platform: integrations, workspaces, settings and system operations.
- Security & Governance: users, roles, approvals, requests, audit and security.
- AFIO: project/flow orchestration and development intelligence.

Final labels and grouping must be reconciled with the actual registered routes and permissions before changing navigation. Do not create dead menu entries.

## 7. Non-negotiable compatibility contract

The redesign must preserve unless a separate reviewed change explicitly authorizes otherwise:

- Existing public route URLs and deep links.
- Authentication, session storage/refresh behavior and Master Admin checks.
- Backend authorization and permission semantics.
- Existing API endpoints, request/response contracts and error handling.
- Encrypted chat transport and cryptographic compatibility.
- Existing task, classification, provider, resource and knowledge business rules.
- Supabase as the current operational database; no database reset or unapproved migration.
- Existing data and historical records.
- Existing user-configured settings where supported.
- Manual production deployment authority.

Frontend and backend must evolve together when a real workflow needs backend support. Do not simulate server capabilities in the UI. Any backend contract change must be explicit, additive where possible, tested and documented.

## 8. Architecture and implementation method

- Continue the existing React 19, Vite, Tailwind v4, feature-driven frontend architecture.
- Use existing Motion, Lucide React, Zustand, Zod, TanStack Query/Table where they fit current patterns; do not install libraries just to increase the stack.
- Evaluate React Flow / XYFlow for AFIO graph capabilities at the implementation stage.
- Keep feature boundaries clear and shared components independent of feature internals.
- Preserve encrypted chat transport outside generic JSON API abstractions.
- Use existing backend-new modular monolith and adapters; do not bypass established application services.
- Keep AFIO canonical definitions in versioned code-managed config under `config/afio/`; do not create a new AFIO Supabase schema under the selected config-storage decision.
- Runtime logs, execution history and telemetry remain in operational storage and are referenced from AFIO config.

## 9. Delivery strategy

Do not attempt a single giant rewrite. Deliver complete vertical slices while progressively replacing the old experience.

1. **Baseline reconciliation:** inventory every route, feature, API, permission, design setting and user-facing workflow. Mark actual, partial, planned and unverified behavior accurately.
2. **Design system foundation:** tokens, themes, typography, primitives, motion rules, responsive shell and design-system preview.
3. **Global shell:** login/entry, navigation, header, search, notifications, profile and responsive behavior.
4. **Core AI workspace:** Chat AI and attachment experience without changing encrypted transport contracts.
5. **Task and execution workspace:** task lifecycle, resource resolution, execution and history.
6. **AI administration:** providers, models, profiles, utilities, capabilities and operations.
7. **Knowledge and file workflows:** split complex pages into focused workflows with real processing states.
8. **Governance and platform operations:** users, roles, approvals, security, audit, diagnostics and reports.
9. **AFIO:** config foundation, registry, hierarchy, relationship graph, lifecycle, evidence and guarded AI operations.
10. **Product-wide consistency pass:** responsive review, accessibility, reduced-motion, performance, visual regression and end-to-end workflow verification.

Within each phase, implement small, coherent features. Do not mark a flow complete because its UI exists.

## 10. Definition of done

A redesigned workflow is complete only when:

- It has a coherent modern visual design in both themes.
- Motion is purposeful, performant and reduced-motion aware.
- Every visible control performs its advertised action or is clearly labelled unavailable/planned.
- Real API/config behavior is connected; no fake data or fake progress is presented as live.
- Loading, empty, error, success, permission-denied and recovery states are handled.
- Existing contracts and data are preserved or an explicit reviewed migration exists.
- Keyboard, screen-reader labels and responsive layouts are considered.
- Tests and CI evidence support the claimed implementation status.
- Documentation and route/navigation inventory are updated.

## 11. First execution step

Start with a complete route-to-feature-to-API inventory and design-system audit. Identify the current global shell, theme implementation, legacy CSS overlap, duplicated page patterns, current motion usage and all critical compatibility boundaries. Then implement the design foundation and migrate one representative vertical slice before rolling the system across every feature.
