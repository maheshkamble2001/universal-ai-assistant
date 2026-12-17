# Aether Project Mapping & Relationships

## Purpose

This module is a code-managed architecture map for Aether. It documents how project workflows, implementation components, architecture dependencies, UI pages and API entrypoints relate to one another.

It is not an operational workflow engine and is not connected to live Tasks, Users, Providers, Models, Resources, Executions or operational database records.

## Source of truth

- `frontend/src/config/aetherWorkflowRegistry.js` contains the project workflow inventory.
- `frontend/src/config/aetherProjectMap.js` derives architecture entities and relationships from that inventory.
- `frontend/src/features/admin-shell/pages/WorkflowManagementPage.jsx` presents the architecture explorer, relationship browser, impact view and copyable change proposal.

Update the code-managed registry through reviewed source changes. Keep entity IDs stable. Every dependency and entrypoint must describe an architecture concept or code boundary, not a live database row.

## Relationship model

- `contains`: the project contains a workflow.
- `implements`: a workflow is implemented by a component.
- `depends_on`: a workflow depends on an architecture capability or subsystem.
- `exposes`: a workflow is exposed through an application page or route.
- `calls`: a workflow calls an API entrypoint.

## Change lifecycle

1. Update the code-managed architecture registry in a reviewed source change.
2. Inspect affected entities and connected workflows in the Project Mapping page.
3. Prepare a change proposal describing scope and expected outcome.
4. Review and approve implementation manually.
5. Update source code, tests and documentation in a separate development change.

The Project Mapping page does not persist proposals, mutate runtime workflows, update operational records, apply database migrations or deploy code.

## Database boundary

No Supabase schema or operational database table is required for this feature. The earlier draft workflow-registry SQL/API was not applied to Supabase and has been removed from the active implementation to preserve the architecture-only boundary.
