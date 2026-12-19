# Aether Design Detail Tracking Standard

## Purpose

Track the complete design of Aether at a level small enough that an individual control, visual token, state, interaction or animation can be inspected, compared, changed and verified. This standard covers product design and implementation evidence; it does not turn the architecture map into a live operational database.

## Non-negotiable experience boundaries

- Aether AI and Master Admin have independent design ownership, navigation, visual composition, interaction patterns and design review histories.
- Shared capabilities are integration contracts, not shared screens. A shared API, event or resource contract may be referenced by both experiences without merging their design records.
- Every design record has exactly one primary owner: `AETHER_AI`, `MASTER_ADMIN` or `SHARED`. A shared record is only for a genuinely shared primitive or contract, never a shortcut for combining two experiences.
- The architecture map may link to design records, but it must not claim that a design detail is implemented or verified merely because it is registered.
- Do not create backend endpoints or database tables solely to display a design specification. Start with a version-controlled design registry; introduce persistence only when multi-user editing, authorization, audit, or runtime collaboration actually requires it.

## Tracking hierarchy

Use this hierarchy, allowing as many child levels as practical:

1. **Experience** — Aether AI or Master Admin.
2. **Journey / workflow** — a user goal and its sequence of screens/actions.
3. **Page / screen** — route, purpose, entry conditions, exit/outcome.
4. **Region / section** — header, navigation, content region, inspector, footer, etc.
5. **Component instance** — the specific button, field, menu, card, table, dialog, graph node, tooltip, and so on.
6. **Design detail** — one independently reviewable property or behavior of that instance.
7. **State / variant** — default, hover, focus, active, selected, disabled, loading, success, error, empty, permission-denied, responsive variant.
8. **Evidence** — source file/line, screenshot or capture reference, test, accessibility check, review note, or verification result.

A record can link to parent and sibling records, but hierarchy must not be confused with dependency or integration relationships.

## Design detail taxonomy

Each detail should have one primary category and may have secondary tags:

- **Layout:** page frame, grid, columns, alignment, ordering, positioning, sticky/fixed behavior, density, overflow, scroll behavior.
- **Visual tokens:** color token, surface, typography family/size/weight/line-height, spacing, padding, margin, border, radius, shadow, opacity, icon and icon size.
- **Component anatomy:** label, helper text, prefix/suffix, affordance, hit area, content hierarchy, slots, composition and reusable variants.
- **Interaction:** click/tap, hover, focus, keyboard shortcut, tab order, selection, drag/drop, resize, context menu, undo/recovery.
- **Motion:** trigger, from/to state, duration, delay, easing, direction, sequencing, interruption, reduced-motion alternative.
- **Functional state:** idle, loading, success, warning, error, empty, disabled, read-only, permission-denied, offline and partial result.
- **Responsive behavior:** breakpoint, reflow, collapse, hide/show, touch target, mobile navigation and viewport-specific exceptions.
- **Accessibility:** semantic role, accessible name, description, focus order, focus visibility, contrast, keyboard support, announcements and reduced motion.
- **Content design:** labels, instructions, helper copy, validation copy, empty-state guidance, confirmation and recovery messages.
- **Data presentation:** sorting, filtering, grouping, pagination, density, formatting, truncation, tooltip and table/card transformations.
- **Integration contract:** navigation destination, workflow step, API/event contract, permission boundary, data dependency and failure handoff.

Track exact values where they are known (for example token name, CSS class, duration or breakpoint). If a value has not yet been decided, mark it as `TBD`; never invent a value to make a record look complete.

## Required design record contract

Every design detail record should support these fields:

| Field | Meaning |
| --- | --- |
| `id` | Stable, unique identifier; do not change when the display label changes. |
| `owner` | `AETHER_AI`, `MASTER_ADMIN` or `SHARED`. |
| `experienceId` | Owning experience; absent only for a genuinely shared primitive/contract. |
| `journeyId` | Parent journey/workflow reference, when applicable. |
| `pageId` | Parent page/screen reference. |
| `parentId` | Parent region/component/detail identifier. |
| `name` / `description` | Human-readable name and intended behavior. |
| `category` | One primary taxonomy category. |
| `scope` | Page, region, component, instance, state, token or contract. |
| `specification` | Structured expected appearance/behavior, including exact values or explicit TBDs. |
| `variants` | State and responsive variants with their own expected behavior. |
| `relationships` | Typed links to related details, workflows, pages, components and contracts. |
| `implementation` | Source references and actual implementation status; never inferred from the spec. |
| `verification` | Evidence references and verification status. |
| `version` | Design record version and change history reference. |
| `rationale` | Why the decision exists and the user problem it solves. |

Use stable IDs and typed relationships. Avoid storing the whole design of a page in one unstructured description.

## Independent lifecycle dimensions

Do not use one generic status for everything. Track these dimensions independently:

### Specification
- `DRAFT`
- `REVIEW`
- `APPROVED`
- `DEPRECATED`

### Implementation
- `NOT_STARTED`
- `IN_PROGRESS`
- `IMPLEMENTED`
- `BLOCKED`

### Verification
- `NOT_VERIFIED`
- `PASS`
- `FAIL`
- `WAIVED` (must include approver and reason)

A detail is fully complete only when its specification is approved, implementation is evidenced, and applicable verification passes. A waiver is visible and never silently counted as a pass.

## Interaction and motion detail template

For each meaningful interaction, capture:

- Trigger and initiating control.
- Preconditions and permission requirements.
- Initial state and expected resulting state.
- User-visible feedback and next action.
- Loading, duplicate-submit, failure and recovery behavior.
- Keyboard and touch behavior.
- Focus placement/return behavior.
- Related workflow and navigation destinations.

For each animation, capture:

- Purpose (what the movement communicates).
- Trigger and affected element(s).
- Start/end properties.
- Duration, delay and easing (or TBD).
- Interruption/reversal behavior.
- Reduced-motion alternative.
- Performance notes for large lists, graphs or repeated elements.

Motion must be purposeful, brief, accessible and non-blocking. Never use animation alone to communicate status. Avoid fake progress and decorative infinite motion.

## Evidence and change tracking

- Every implementation claim must point to a real source reference (file and symbol/line where available).
- Every verification claim must point to evidence: test/check result, accessibility review, responsive capture, or a documented manual check.
- Keep design specification, implementation evidence and verification evidence separate.
- Record who/what changed a detail, when, why, previous value, new value and impacted records.
- Before accepting a design change, show impacted pages, component instances, journeys and ownership boundaries.
- Preserve a versioned history and a reviewable diff; do not overwrite the only record of a prior approved decision.
- Screenshots are evidence, not the canonical design specification.

## Design workspace requirements

The future Design Details workspace should provide:

1. Search across every level, including tiny details and exact token/property names.
2. Filters for owner, journey, page, component, category, state, breakpoint and lifecycle dimension.
3. A hierarchy/tree view and a detail inspector.
4. A page/component composition view that can drill from screen to individual property/state.
5. A comparison view for design versions and before/after changes.
6. An impact view showing affected instances and workflows without merging experience ownership.
7. Evidence links and a clear gap list for unspecified, unimplemented or unverified details.
8. Separate Aether AI and Master Admin design workspaces, with an optional cross-experience integration view for shared contracts only.
9. Simple, Details and Advanced levels of disclosure so the interface remains understandable while retaining deep technical detail.
10. Explicit provenance labels distinguishing code-managed specifications, observed implementation and verified evidence.

## Initial implementation approach

- Keep the existing Project Mapping & Relationships page focused on architecture and workflow relationships.
- Add a separate Design Details area/workspace rather than overloading architecture nodes with CSS-level properties.
- Start with a version-controlled, schema-validated registry and a small real vertical slice. Do not populate fabricated page details or claim uninspected components are tracked.
- Inventory actual routes and components from source before registering their implementation details.
- Reuse existing theme tokens, component conventions and motion/accessibility infrastructure where they exist.
- Add backend persistence only after a concrete requirement for shared editing, permissions, audit history or server-side collaboration is established.
- Keep Aether AI and Master Admin registries separate; use explicit typed references for genuine shared contracts.

## Definition of done

A design detail is trackable when it has a stable ID, owner, parent context, category, explicit specification, applicable states/responsive variants, typed relationships and separate implementation/verification evidence. A design-tracking feature is complete only when users can find a tiny detail, inspect its context, understand its current lifecycle, compare its changes and trace its impact without confusing specification with implementation.
