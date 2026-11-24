# Admin Panel Page Design Guidelines

These rules apply to every new and existing Master Admin page.

## 1. One page, one primary responsibility

- A page owns one clear management responsibility.
- Do not combine unrelated management workflows, large forms, analytics, settings and history into one screen.
- Split large workflows into dedicated routes and submenu entries.
- Use tabs only for closely related views of the same record or workflow; tabs must not become a substitute for separate management pages.
- Keep list pages focused on search, filters, pagination and a concise summary. Put create/edit workflows elsewhere in a modal, drawer or dedicated page.

## 2. Choose the right interaction surface

### Dedicated page
Use a new route and submenu item when the task:
- Has its own lifecycle, permissions, navigation or audit needs.
- Contains a multi-step workflow or a large/long form.
- Needs a full table, dashboard, history or detailed configuration.
- Is a distinct management responsibility.

### Modal
Use a modal for:
- Short create/edit forms (normally a small number of fields).
- Confirmations and destructive-action warnings.
- Small focused actions that should preserve the current list context.

Modal rules:
- Close with the close button, Escape, or backdrop where safe.
- Prevent closing while a save/critical action is in progress.
- Show validation and API errors inside or immediately adjacent to the modal.
- Do not put an entire management dashboard inside a modal.

### Drawer
Use a side drawer for:
- Read-only record details and contextual metadata.
- Quick settings or secondary actions while retaining the current list.
- Short contextual workflows that benefit from seeing the underlying page.

## 3. Keep pages understandable

- Use clear page titles, short descriptions, breadcrumbs and consistent spacing.
- Separate summary, filters, list, details and actions into understandable sections.
- Use dedicated detail routes when a record has substantial content or its own workflow.
- Provide loading, empty, error and success states.
- Use pagination or server-side filtering for large collections.
- Keep primary actions visible; move secondary actions into a contextual menu or drawer.

## 4. Navigation and permissions

- Every full management page must have a registered route and an appropriate submenu entry.
- Planned pages must be visibly marked as planned and must not link to dead routes.
- Navigation visibility is not authorization. Enforce Master Admin and permission checks on backend APIs.
- Destructive, activation, deployment and protected configuration actions require explicit confirmation and server-side authorization.
- AI-generated resources must never be enabled or deployed automatically; deployment remains a Master Admin approval action.

## 5. Page Management responsibilities

Keep Page & Navigation Management separate from application content management. Its future dedicated sub-pages may include:
- Page Catalogue
- Menu & Sub-menu Configuration
- Page Access & Permissions
- Page Ordering and Visibility
- Page Activity / Change History

Changes to the page registry must use a protected backend API and be audited. A read-only catalogue must not display controls that imply changes are persisted.

## 6. Definition of done for a new admin page

- A single primary responsibility is documented.
- The page has its own route and submenu entry, or is explicitly a modal/drawer action within a related page.
- Forms and detail workflows are split into modals, drawers or dedicated pages as appropriate.
- Loading, empty, error and success states are present.
- Backend permission enforcement and audit requirements are considered.
- Tests are added for the completed behavior and run at the project-wide testing stage agreed for the project.
