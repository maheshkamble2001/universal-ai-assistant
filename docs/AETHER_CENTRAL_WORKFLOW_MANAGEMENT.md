# Aether Project Mapping & Relationships

## Purpose

This module is a code-managed architecture map for Aether. It documents how project management areas, workflows, AI systems, abilities, modules, components, APIs, UI pages, dependencies and infrastructure boundaries relate to one another.

It is not an operational workflow engine and is not connected to live Tasks, Users, Providers, Models, Resources, Executions or operational database records.

## Source of truth

- `frontend/src/config/aetherWorkflowRegistry.js` contains the reviewed workflow inventory.
- `frontend/src/config/aetherProjectMap.js` derives typed architecture entities and relationships from that inventory and includes a static transcription of API router mounts from `backend-new/src/app/routes.js`.
- `frontend/src/features/admin-shell/pages/WorkflowManagementPage.jsx` presents the architecture explorer, type filters, relationship browser, direct dependency graph explorer, registry coverage audit, transitive impact view and copyable change proposal.

The map version is declared in `aetherProjectMap.js`. Keep entity IDs stable. Update the code-managed registry through reviewed source changes. Every dependency and entrypoint must describe an architecture concept or code boundary, not a live database row.

## Architecture entity types

- Project: Aether root node.
- Management: static grouping of related Admin entrypoints.
- Workflow: a registered project flow and its implementation state.
- AI system: Core AI or the broader AI systems layer.
- Ability: an AI capability represented by a workflow or ability component.
- Module: a logical architecture area grouping related workflows.
- Component: a service, router, executor or other implementation boundary named in the registry.
- API / UI page: registered application entrypoints.
- Dependency / Infrastructure: architecture dependencies and platform boundaries referenced by workflows.

These are descriptive architecture entities. API `USE` records represent router mount prefixes, not every nested endpoint; direct route records are labeled separately. Keep the API mount inventory synchronized with `backend-new/src/app/routes.js`. These records do not assert live runtime availability or health.

## Relationship model

- `contains`: parent architecture area contains a child.
- `implements`: a component implements a workflow or ability.
- `uses`: a workflow uses a component, ability, management or infrastructure boundary.
- `depends_on`: a workflow depends on an architecture dependency.
- `exposes`: a workflow is exposed through an application page or route.
- `calls`: a workflow calls a registered API entrypoint.

Other relationship vocabulary such as `triggers`, `connects_to` and `replaces` may be introduced when supported by explicit architecture evidence. Do not infer event or replacement relationships without evidence.

## Change impact and approval

The impact view traverses registered relationships to show direct and indirect potential impacts. Direction rules are explicit: changes to a dependency or used component can affect its consumer (`depends_on` / `uses` are traversed in reverse); implementation, exposure and API-call paths are traversed from source to target; `connects_to`, if added with evidence, is traversed both ways. `contains` is excluded because it is organizational grouping, not a dependency. The shortest discovered path is displayed for each impacted entity. This remains an architecture-level aid, not a source-code dependency scanner or proof of runtime impact.

The graph explorer displays the selected entity and up to 14 direct relationships; it is a navigational view, not a force-directed graph or runtime topology. The coverage audit checks the static registry for workflows without component links or entrypoint links, isolated entities and broken relationship endpoints. It does not scan the repository or prove that all source-code routes and services have been registered. API mount and direct-route counts are reported separately.

The change proposal is a copyable review artifact only. It is not persisted or auto-approved.

1. Update the code-managed architecture registry in a reviewed source change.
2. Inspect affected entities and connected workflows in the Project Mapping page.
3. Prepare a change proposal describing scope and expected outcome.
4. Review and approve implementation manually.
5. Update source code, tests and documentation in a separate development change.

The Project Mapping page does not mutate runtime workflows, update operational records, apply database migrations or deploy code.

## Database boundary

No Supabase schema or operational database table is required for this feature. The earlier draft workflow-registry SQL/API was not applied to Supabase and has been removed from the active implementation.
