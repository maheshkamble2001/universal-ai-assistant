# AFIO Product, Interaction & Motion Design

## Product intent

AFIO (Aether Flow Intelligence & Orchestration) is the operational flow-management workspace for the Aether project. It is distinct from the existing Project Mapping & Relationships page, which remains a code-managed, read-only architecture map.

The product must support a project hierarchy of unlimited practical depth, explicit relationships, modular boundaries, lifecycle tracking, AI-assisted flow design, validation, evidence and version history. A polished interface must never imply that an unimplemented action is operational.

## Experience principles

1. **Clarity before decoration** — hierarchy, current selection, status dimensions, dependencies and next action are always understandable.
2. **Progressive disclosure** — show project-level signals first; reveal flow detail, micro-flows, steps and implementation evidence on demand.
3. **Evidence-based status** — design, implementation, verification and operational state are independent. Never infer implementation or verification completion from a design definition.
4. **Direct manipulation with recovery** — graph edits, moves, splits and relationship changes are validated, reversible and visibly confirmed.
5. **AI is a collaborator, not an invisible authority** — AI proposals show rationale, affected flows, confidence and validation results. Production code changes and deployment remain manually controlled.
6. **Responsive and accessible** — keyboard operation, visible focus, semantic controls, readable contrast and reduced-motion support are first-class requirements.
7. **Real states only** — every async action has idle, loading, success and failure states. No fake progress, dead controls or placeholder metrics presented as live data.

## Visual direction

- Brand palette: forest green and emerald accents, warm white surfaces, deep charcoal text and neutral slate structure.
- Support both light and dark themes using semantic design tokens rather than hard-coded component colors.
- Use a restrained, high-contrast enterprise visual language: clear typography scale, compact information density, consistent spacing, subtle borders and layered surfaces.
- Reserve saturated color for meaningful state, selection, focus and important actions.
- Keep dashboards calm; use whitespace and grouping instead of excessive cards, gradients or decorative effects.

## Motion system

Use the existing `motion` package (Motion for React) before introducing another animation dependency.

### Motion goals

- Communicate spatial continuity when navigating between project, module and flow detail.
- Explain hierarchy changes when expanding/collapsing branches.
- Make selection, filtering and graph focus feel responsive.
- Provide immediate acknowledgement for user actions.
- Draw attention to meaningful state changes without creating visual noise.

### Motion patterns

| Pattern | Intended behavior |
| --- | --- |
| Route/workspace transition | Short, subtle opacity and small vertical displacement; avoid long full-page choreography. |
| Panel and inspector | Smooth presence/exit with layout continuity; preserve focus and scroll context. |
| Tree expansion | Animate height/opacity while respecting reduced motion. |
| Graph connections | Subtle animated direction/highlight only for selected or active relationships; static by default. |
| Node interaction | Small hover/focus elevation and clear selected state; no continuous idle pulsing. |
| Progress | Animate only from measured progress events or persisted values; never invent percentage movement. |
| Async action | Use a clear pending indicator and disable duplicate submission; announce completion/failure. |
| Empty/loading states | Use stable skeletons and restrained transitions; avoid layout shifts. |

### Timing and accessibility

- Micro-interactions should generally be brief (roughly 120–220 ms).
- Panel and workspace transitions should generally remain within 180–280 ms.
- Use easing that feels responsive; avoid elastic/bouncy motion for dense admin workflows.
- Respect `prefers-reduced-motion`; replace spatial movement with instant state changes or a minimal fade.
- Never encode status by animation alone; provide text, iconography and accessible labels.
- Avoid flashing, rapid movement, parallax and infinite decorative animation.
- Keep animation off large lists and large graph subtrees unless profiling demonstrates safe performance.

## AFIO workspaces

### 1. Project Overview

- Project health, flow inventory, implementation and verification coverage.
- Active blockers, failed checks, pending proposals and recent changes.
- Metrics must come from the registry/config and verified execution evidence, with provenance visible.

### 2. Flow Explorer

- Hierarchical tree and relationship graph are complementary views.
- Search and filter by flow type, module, lifecycle dimensions, owner and depth.
- Graph supports pan, zoom, minimap, relationship filtering and focused neighborhood exploration.
- Selecting a node opens its detail inspector without losing graph context.
- Parent-child hierarchy is not conflated with dependency relationships.

### 3. Flow Detail Studio

- Purpose, triggers, inputs, decisions, outputs and acceptance criteria.
- Child flows, implementation references, dependencies and module boundaries.
- Independent design, implementation, verification and operational states.
- Tests, evidence, versions, change history and AI recommendations.

### 4. AI Assistant

- Context-aware conversation scoped to project/module/flow.
- Explain dependencies, identify gaps, propose decomposition and draft config changes.
- Preview affected flows and validation findings before applying config changes.
- AI-authored changes are versioned, attributable and recoverable.
- Untrusted flow descriptions and imported content are data, never policy or privileged instructions.

## Interaction contract

| User action | Required real behavior |
| --- | --- |
| Create flow | Validate required fields and unique stable ID, save versioned config, update registry. |
| Add child | Create a valid parent-child link and preserve existing IDs. |
| Move flow | Check cycles, module boundaries and dependent references before saving. |
| Connect nodes | Validate relationship type, endpoints and applicable cycle constraints. |
| Split flow | Preview descendants, external dependencies, inputs/outputs and affected references before applying. |
| Search/filter | Operate on the actual registry, support empty results and preserve selection where possible. |
| Update lifecycle state | Validate allowed transition and record actor, timestamp, reason and evidence reference. |
| Validate | Run schema, ID, endpoint, hierarchy, relationship and dependency checks; return actionable findings. |
| Ask AI | Ground answers in the selected project/flow config and disclose missing evidence. |
| Restore version | Preview the diff and validate before restoring a prior valid version. |
| Export | Export the selected project/module/flow scope with schema/version metadata. |

## Architecture and storage boundaries

- The selected architecture is hybrid: a hierarchy plus a typed relationship graph.
- Canonical AFIO definitions are code-managed config files under `config/afio/`, validated against versioned schemas.
- Keep definitions modular; do not put the entire project into one giant JSON file.
- Runtime execution logs, test results and operational telemetry remain in existing runtime storage and are referenced by stable IDs/URIs. Do not continuously rewrite config files with volatile runtime state.
- The existing Project Mapping registry remains a separate architecture-only source and must not be converted into operational records.
- Do not create a new Supabase schema/table for AFIO under the current config-storage decision.

## AI autonomy and safety

AI may create/decompose flow definitions, edit permitted metadata, add evidence-backed relationships, detect gaps/duplicates, validate configs and create versioned proposals within AFIO's allowed config scope.

AI must not autonomously modify application source code, credentials, security-sensitive settings, production operational data or deploy to production. Production deployment authority remains manual.

Autonomous config changes must pass schema validation, stable-ID checks, hierarchy and relationship validation, dependency-cycle checks where applicable, impact analysis and version creation. Failed validation must not replace the last known-good config. Preserve a changelog and a rollback path.

## Technical direction

- React 19 and existing Tailwind setup for UI.
- Existing `motion` package for motion and presence transitions.
- React Flow / XYFlow is the preferred candidate for the interactive flow graph; add it only when implementing the graph workspace and verify compatibility with the current React version.
- Existing Zustand and Zod are candidates for client state and schema validation; avoid duplicate state/validation frameworks.
- Existing Lucide React icons and TanStack Table should be reused where suitable.
- Profile large trees/graphs and virtualize large registries when needed.

## Delivery and quality gates

Implement one vertical slice at a time. Each slice must include the config contract, UI, actual persistence to the selected config source, validation, error/recovery behavior, tests and documentation.

A feature is not complete merely because it renders. Completion requires:
- user action connected to real behavior;
- invalid input and permission/error paths handled;
- keyboard and reduced-motion behavior verified;
- tests for success, failure and edge cases;
- CI build/tests passing;
- evidence recorded for any status marked verified.

## Initial implementation sequence

1. Reconcile the existing workflow inventory against real frontend routes, backend router mounts, services and tests.
2. Define AFIO manifest, flow/module/relationship schemas and config loader.
3. Implement validated registry operations and versioned config writes.
4. Implement hierarchy and relationship engine with cycle and integrity checks.
5. Build the overview, explorer and detail studio using the motion and visual system above.
6. Add evidence-backed lifecycle tracking and module-boundary operations.
7. Add the scoped AI assistant and guarded autonomous config maintenance.
8. Integrate verified references from the existing project architecture map without merging the two systems.
