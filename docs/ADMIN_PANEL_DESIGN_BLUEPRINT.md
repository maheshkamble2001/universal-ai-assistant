# Universal AI Assistant — Master Admin Panel Design Blueprint

Status: Design baseline for the Admin Panel. This document is the reference for completing page layouts before expanding management functionality.

## 1. Global application shell

### Desktop
- Fixed left navigation sidebar (collapsible management groups).
- Top header with breadcrumb, current page title, Master Admin identity and global notifications.
- Main content uses a centered responsive content width with consistent spacing.
- Sidebar groups expand/collapse independently; the active page's group is expanded automatically.

### Tablet and mobile
- Sidebar becomes an off-canvas drawer with a backdrop.
- Header exposes a menu control and compact page title.
- Tables remain usable with horizontal overflow or switch to compact record cards when a page's data density requires it.
- Forms use one column on narrow screens and two columns only when fields are short and related.

### Global navigation rules
- Every registered full page has a stable route and one submenu location.
- Planned pages are visibly labelled Planned and are not links.
- Breadcrumbs show Admin / Management / Page.
- Page title and description explain one responsibility.
- Navigation visibility never replaces backend authorization.

## 2. Design language

- Visual style: calm, professional administration interface; neutral slate surfaces, indigo primary actions, semantic status colors.
- Page background: light neutral; content surfaces: white with subtle borders.
- Use consistent 4px spacing increments, rounded cards, readable typography and restrained shadows.
- Primary action: one per page where possible. Secondary actions are outlined or contextual.
- Tables: concise columns, row hover, clear empty/loading/error states, pagination and responsive overflow.
- Forms: labels above controls, helper text for consequential settings, inline validation and save/cancel actions.
- Status: use consistent badges; never rely on color alone.
- Destructive or security-sensitive operations require confirmation and explicit explanation.

## 3. Reusable page layout

1. Breadcrumb and page heading.
2. Short page description and primary action.
3. Optional metric strip (only when metrics materially help).
4. Search and filters, grouped together.
5. Main list or focused form/content section.
6. Pagination or secondary information.
7. Contextual drawer for quick record details.
8. Modal for short create/edit/confirm workflows.

Do not force every page to show all eight sections. Include only sections relevant to that page.

## 4. Management and page-by-page design

### 4.1 Overview
- Admin Dashboard: platform health summary, pending approvals, AI service status, recent admin activity and shortcuts to high-priority management pages.
- Notifications are a focused panel/route, not a second dashboard embedded in every page.

### 4.2 User & Access Management
- Users: summary counts; search; role/status filters; paginated users table. Add/edit user in modal; user details and sessions in drawer or dedicated detail page.
- Roles & Permissions: role selector/list on one side and permission groups on the other; protected Master Admin role is read-only. Save changes with confirmation.
- Workspaces: searchable workspace list; create/edit workspace in modal; membership management and workspace details in separate pages/drawers.
- Invitations (planned): invitation list, status/expiry filters, create/resend/revoke modals.
- Sessions (planned): session inventory, filters and revoke confirmation.

### 4.3 AI Management
- Providers: provider list, connection/health state and enabled state. Add/edit provider in modal; credential fields masked; test connection is a focused action with visible result.
- AI Profiles: profile list with workspace/provider/model columns. Create/edit in modal only if form remains short; detailed instruction configuration gets a dedicated profile detail page.
- Model Catalogue (planned): model inventory and provider mapping.
- Model Routing (planned): routing rules list; rule editor as dedicated multi-section page; test/simulation as separate focused panel.
- Usage & Costs (planned): date range, provider/model filters, cost and token metrics, usage breakdown.
- Multi-AI Collaboration (planned): collaboration strategies, workflow definitions, run history and safety controls as separate sub-pages.

### 4.4 Feature & Capability Management
- Feature Catalogue: searchable catalogue, category/lifecycle filters and compact table. Register/edit metadata in modal. Lifecycle changes require confirmation and do not themselves deploy capabilities.
- Feature Access (planned): permission matrix and user/role scope.
- Capability Configuration (planned): dedicated configuration page per capability or capability group.
- Feature Versions (planned): version history and compatibility details.

### 4.5 Knowledge Management
- Knowledge Library: document inventory, status and source filters; upload/add source modal; document details in drawer.
- Knowledge Sources (planned): source connectors, source credentials and sync schedule as separate pages.
- Document Processing (planned): extraction jobs, OCR status and processing errors.
- Indexing & Embeddings (planned): index health, embedding model and re-index jobs.
- Search & RAG Settings (planned): retrieval settings, test query playground and citations.
- Review & Publishing (planned): review queue, approval details and publish confirmation.
- Version History (planned): document versions and restore preview.

### 4.6 Security Management
- Security Overview: high-level security posture and critical alerts.
- Authentication Policies (planned): login/session policies and MFA options.
- API Security (planned): API key inventory, scopes and rotation workflow.
- Threat Monitoring (planned): security events, filters and event details.
- Active Sessions: keep as a distinct page rather than mixing it into general security settings.

### 4.7 Approval & Request Management
- Approval Center: pending queue, risk/status filters and request details in drawer; approve/reject requires explicit confirmation and reason where applicable.
- Requests: incoming request list and request status; link to the Approval Center for decisions.
- Approval History (planned): completed decisions and filters.
- Deployment Approvals (planned): separate high-impact queue; never automatically deploy after AI preparation.

### 4.8 Plugin & Integration Management
- Plugin Marketplace (planned): discover/search catalogue and plugin details.
- Connected Integrations (planned): connection inventory and connection health.
- Plugin Permissions (planned): permission scopes and approval.
- Plugin Validation (planned): isolated validation results and security review; activation remains Master Admin-controlled.

### 4.9 AI Operations Management
- Operations Center: request throughput, provider/model health, latency and error trends.
- Queue Management (planned): queued/running/failed work, retry and cancel confirmation.
- AI Health (planned): service/provider health details.
- Performance Monitoring (planned): latency, token throughput and capacity trends.

### 4.10 Diagnostics & Evaluation Management
- Diagnostics: diagnostic categories, run history and result details.
- AI Evaluation: evaluation datasets, runs and model comparison. Dataset editor and run configuration should be dedicated pages/modals according to complexity.
- Test Scenarios (planned): scenario catalogue and editor.
- Quality Reports (planned): quality trends and report details.

### 4.11 Notification Management
- Notification Center (planned): delivery overview and searchable notification history.
- Templates (planned): template list; short edit modal, full template editor page if complex.
- Delivery & Retry Health (planned): outbox, retry attempts and failed delivery details.
- Preferences (planned): channels and per-event preferences.
- Retention settings belong in a clearly labelled settings page/section.

### 4.12 Dependency Intelligence
- Dependency Inventory (planned): package inventory and version/status filters.
- Vulnerability Monitoring (planned): severity summary, affected packages and advisory details.
- Update Recommendations (planned): proposed updates, compatibility notes and approval workflow.

### 4.13 Backup & Disaster Recovery
- System Operations: system health and backup overview only; do not mix restore operations into a crowded dashboard.
- Backup History (planned): backup list, metadata and integrity status.
- Restore Management (planned): restore point selection and restore preview on its own page; confirmation modal for execution.
- Recovery Validation (planned): validation runs and evidence.

### 4.14 Audit & Activity Management
- Audit Logs: filterable audit table; event details in drawer; sensitive values must be redacted.
- User Activity (planned): user-scoped event history.
- Admin Activity (planned): administrative action history.
- Configuration History (planned): before/after metadata where safe, with secrets redacted.

### 4.15 System Configuration Management
- General Settings (planned): grouped application settings.
- Language & Voice (planned): language, speech input/output and voice style.
- API Configuration (planned): endpoints, limits and integration settings; secrets handled securely.
- Storage Configuration (planned): storage providers, capacity and retention.
- Complex settings groups must use separate routes rather than a single mega-settings page.

### 4.16 Reports & Analytics Management
- Usage Reports (planned): usage metrics and date filters.
- Cost Reports (planned): provider/model cost breakdown.
- Security Reports (planned): security posture and event trends.
- System Health Reports (planned): uptime, job health and resource trends.
- Each report type gets its own page; export and schedule actions are contextual.

### 4.17 Page & Navigation Management
- Page Catalogue: read-only registry overview with registered/planned status.
- Menu & Sub-menu Configuration (planned): group and item ordering.
- Page Access & Permissions (planned): route-to-permission mapping.
- Page Visibility & Ordering (planned): enable/disable navigation visibility and reorder items.
- Page Activity (planned): registry change history.
- Registry edits require protected backend APIs and audit records.

## 5. Interaction surface decision matrix

| User action | UI surface |
|---|---|
| Create a short record | Modal |
| Edit a few fields | Modal |
| Complex multi-step create/edit | Dedicated page |
| Confirm delete/revoke/restore/enable | Confirmation modal |
| View quick record details | Drawer |
| View full record history or configuration | Dedicated page |
| Configure many related settings | Dedicated settings page with focused sections |
| Compare analytics over time | Dedicated report page |
| Run a focused test or preview | Drawer or focused page section, depending on complexity |

## 6. Standard states required on every data-driven page

- Initial loading state.
- Empty state with a useful next action where appropriate.
- Error state with retry.
- Success feedback after a completed action.
- Saving/processing state to prevent duplicate submissions.
- Disabled state and explanation when a user lacks permission.
- Confirmation for irreversible or high-impact actions.

## 7. Accessibility and responsive rules

- Keyboard-operable navigation, modal and drawer; Escape closes overlays when safe.
- Dialogs have accessible labels and visible close controls.
- Inputs always have labels; validation errors are announced and associated with fields.
- Focus should move into an opened dialog and return to the triggering control when closed.
- Tables have semantic headers and remain navigable on narrow screens.
- Never communicate status by color alone.

## 8. Security and governance rules

- Backend authorization is mandatory for every protected read/write action.
- Do not expose provider secrets, tokens, session secrets or sensitive audit payloads in UI.
- Protected Master Admin role and core security controls cannot be edited through ordinary role tools.
- AI can propose and prepare resources; it cannot activate, install or deploy them.
- Deployment requires explicit Single Master Admin approval and an auditable workflow.

## 9. Design completion checklist

- [ ] All management groups and submenu names are approved.
- [ ] Every planned page has a named responsibility and route concept.
- [ ] Every existing page is mapped to one management group.
- [ ] Each page has a defined layout, primary action and states.
- [ ] Modal/drawer/new-page decisions are documented.
- [ ] Responsive and accessibility rules are applied.
- [ ] Reusable components are used consistently.
- [ ] Design review is complete before feature implementation expands.
