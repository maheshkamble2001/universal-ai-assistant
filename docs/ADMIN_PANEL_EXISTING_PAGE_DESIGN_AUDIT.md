# Admin Panel — Existing Page Design Audit

Purpose: identify existing screens that currently combine multiple responsibilities and define the target design split. This is design planning only; it does not claim the new routes or backend workflows already exist.

## Audit findings and target layouts

### Admin Dashboard
Current content: module shortcuts, platform/session verification and notification-related content.
Target:
- Dashboard: health metrics, pending approvals, AI health, recent admin activity and priority shortcuts.
- Notification Center: separate management page.
- Keep detailed analytics in Reports pages, not the dashboard.

### Users
Target:
- Users list page: search, role/status filters, pagination and concise table.
- Add/Edit User: modal for short forms.
- User Details: drawer for quick details; dedicated detail route if profile, access history or sessions become extensive.
- User Sessions: Security Management page.

### Roles & Permissions
Target:
- Roles list/selector and role summary.
- Permission matrix grouped by domain.
- Protected Master Admin role is visibly locked/read-only.
- Edit/save changes in a focused workflow with confirmation; do not combine user management here.

### Workspaces
Target:
- Workspace list and status/member counts.
- Create/Edit Workspace: modal.
- Workspace Details and Memberships: separate pages when workflows grow.

### AI Providers
Current screen includes add and edit provider forms in the same page.
Target:
- Provider Inventory page: provider list, enabled/health state, model count and last check.
- Add/Edit Provider: modal; API key masked and never shown again after saving.
- Provider Connection Test: focused result modal/drawer.
- Provider Models: separate page when model inventory and capability metadata are implemented.

### AI Profiles
Target:
- Profile list with workspace/provider/model filters.
- Short create/edit form: modal.
- System instructions, routing policy and advanced configuration: dedicated Profile Details/Configuration page.
- Profile history and test runs: separate tabs only if they remain one cohesive profile workflow; otherwise separate routes.

### AI Operations
Target:
- Operations Overview: throughput, latency, error rate and provider/model health.
- Recent Requests: dedicated request history page.
- Request Detail: drawer for concise payload metadata; dedicated detail page for full traces, with secrets and sensitive content redacted.
- Queue Management and Performance Monitoring: separate planned pages.

### AI Evaluation
Current screen includes dataset creation, test cases, benchmark execution, run history and run details.
Target:
- Evaluation Overview: recent quality/latency metrics and latest runs.
- Datasets: dedicated list page.
- Dataset Details: test case list and dataset metadata.
- Add/Edit Test Case: modal for short cases; dedicated editor for complex cases.
- Benchmark Runs: dedicated list page.
- Run Details/Comparison: dedicated detail page with model outputs, metrics and safe redaction.

### Diagnostics
Target:
- Diagnostics Overview: system diagnostic categories and latest health.
- Server Errors: separate page with filters and error details.
- Diagnostic Run Details: drawer for short results; dedicated page for long reports.

### Knowledge Management — highest priority split
Current screen combines draft creation, knowledge library, document detail, published search, answer grounding review, retrieved evidence, grounding audit history, export preview, sentence-level decisions, admin notifications, notification preferences, grounding reports and RAG evaluation.

Target pages:
1. Knowledge Library — inventory, search, filters, document status.
2. Add Knowledge Source — short upload/source form in a modal; multi-source ingestion wizard on its own page.
3. Document Details — source metadata, extracted content preview and current status.
4. Document Processing — extraction/OCR jobs and errors.
5. Review & Publishing — approval queue, review notes and publish confirmation.
6. Published Knowledge Search — search UI and result list.
7. Answer Grounding Review — evidence/citation review for one answer.
8. Grounding Audit History — historical decisions and filters.
9. Grounding Reports — scheduled reports and report details.
10. RAG Quality Evaluation — test queries, retrieval quality and evaluation history.
11. Knowledge Indexing & Embeddings — index status, model/configuration and re-index jobs.
12. Version History — document versions and restore preview.

Notification preferences and global admin notifications belong under Notification Management, not inside Knowledge Management. Keep only knowledge-specific grounding alerts as links or filtered views.

### Approval Center
Target:
- Approval Queue: request type, requester, risk, status and age filters.
- Request Details: drawer for concise information.
- Full Request Detail: dedicated page when evidence, generated artifacts or execution plan is large.
- Approve/Reject: confirmation modal with required reason and explicit impact.
- Approval History and Deployment Approvals: separate pages.

### Security Management
Current screen combines authentication settings and active sessions.
Target:
- Security Overview: posture and key alerts.
- Authentication Policies: login/session settings.
- Active Sessions: separate table and revoke actions.
- API Security and Threat Monitoring: separate planned pages.
- Revoke session / rotate credential: confirmation modal.

### System Operations
Current screen combines system health, platform metrics, runtime resources, usage reports and database backups.
Target:
- System Monitoring: health status and service checks.
- Platform Metrics: dedicated metrics page.
- Runtime Resources: CPU/memory/storage trends.
- Backup History: separate page.
- Restore Management: separate high-impact workflow page with preview and confirmation.
- Usage Reports: Reports & Analytics section.

### Audit Logs
Target:
- Audit Logs: filterable event list.
- Event Details: drawer; redact secrets and personal sensitive data.
- User Activity, Admin Activity and Configuration History: separate pages.

### Feature Catalogue
Target:
- Feature Catalogue: list, search and lifecycle filters.
- Register/Edit Feature Metadata: modal.
- Feature Access, Capability Configuration and Versions: separate pages.
- Catalogue lifecycle state must never be presented as runtime deployment/activation.

### Requests
Target:
- Request Queue: incoming requests and status filters.
- Request Details: drawer.
- Decisions remain in Approval Center; avoid duplicating approval controls.

### Page Management
Target:
- Page Catalogue: route inventory and registered/planned state.
- Menu & Sub-menu Configuration: separate page.
- Page Access & Permissions: separate page.
- Page Visibility & Ordering: separate page.
- Page Activity: separate audit history.

## Recommended design completion order

1. Global shell, navigation and responsive behavior.
2. Reusable UI components and Admin Design System preview.
3. Split and define Knowledge Management pages.
4. Split Security and System Operations pages.
5. Split AI Evaluation and AI Operations pages.
6. Define detail routes, modals and drawers for Users, Workspaces, Providers, Profiles and Approvals.
7. Define Plugin, Dependency, Backup/Recovery, Notifications, Reports and Page Management screens.
8. Complete page inventory and visual consistency review.

## Completion criteria

A design is complete only when each existing/planned page has:
- One primary responsibility.
- A page title and short description.
- A defined primary action and secondary actions.
- A layout sketch/section specification.
- Explicit decisions for modal vs drawer vs separate page.
- Loading, empty, error, success and permission-denied states.
- Desktop and mobile behavior.
- Navigation placement and route concept.
- Security/audit implications for consequential actions.

This audit is not a claim that all UI pages have been implemented or tested.
