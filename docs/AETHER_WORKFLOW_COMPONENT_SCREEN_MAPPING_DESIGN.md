# Aether Workflow Component-to-Screen Mapping Design

## Purpose

This design layer maps the source-verified routes to their actual React page/component boundaries, internal screen sections, navigation visibility, and workflow ownership. It extends the Route-to-Screen Reconciliation document.

**Design-only:** no frontend/backend implementation, route changes, API additions, database changes, or navigation changes are included. Existing code is treated as evidence, not as a recommendation that the current UI must remain unchanged.

## 1. Application experience shells

| Experience | Current source boundary | Screen responsibility | Design rule |
|---|---|---|---|
| Aether AI | `/chat` → `features/chat/components/ChatPage.jsx` | User conversation, input environments, ability panels, attachments and outputs | Aether user workspace remains separate from Admin navigation and visual identity. |
| Master Admin | `/admin/*` → `features/admin-shell/components/AdminLayout.jsx` + `AdminSidebar.jsx` | Project data, platform governance, resource/provider configuration, operational management | Admin shell owns admin navigation, permissions, page title, layout and settings. |
| Developer perspective | Workflow Management → `WorkflowPerspectiveWorkspace.jsx` | Explains implementation responsibilities, components, API/backend boundaries and gaps | This is currently a perspective inside Workflow Management, not a separately routed Developer product. |
| Shared capability | Cross-links between Aether, Admin and shared services | Handoff, contracts, ownership, status and evidence | Shared workflow is a relationship layer; do not merge the Aether and Admin shells. |

## 2. Workflow Management screen itself

**Route:** `/admin/workflow-management`  
**Page:** `frontend/src/features/admin-shell/pages/WorkflowManagementPage.jsx`  
**Perspective workspace:** `frontend/src/features/admin-shell/components/WorkflowPerspectiveWorkspace.jsx`

### Current screen composition confirmed from source

- Page heading: Aether Architecture Pipeline.
- Main architecture data: project entities, workflow microflows, Admin AI task-purpose mappings, Developer task mappings and workflow registry.
- Filters: entity type, experience owner, architecture owner and area; text search.
- Selection: architecture entity selection and related-entity details.
- Impact analysis: traverses dependency/implementation/usage/exposure/call/connection relationships.
- Workflow drill-in: expands a workflow and shows its microflow and, for Master Admin workflows, Admin task-purpose and Developer task mappings.
- Perspective workspace: three independent lenses — Master Admin, Developer and Aether AI.
- Proposal preview: builds a change-proposal text with target, rationale, relationships, impact and manual approval boundary. This is a review/copy artifact, not an implementation action.
- Audit indicators: isolated entities, workflows without implementation/component links, workflows without entrypoint links and broken relationships.

### Design interpretation

Workflow Management should become the **control tower for understanding the system**, not the place where every operational task is executed. It should answer:
1. What is the workflow and why does it exist?
2. Who owns it: Master Admin, Developer, Aether AI or Shared?
3. Which screen starts it?
4. Which components and services perform it?
5. What data and resources does it depend on?
6. Which other workflows receive or provide handoffs?
7. What is implemented, partial, planned, unknown or blocked?
8. What is the impact if this workflow changes?

## 3. Master Admin navigation-to-screen mapping

Source: `frontend/src/config/adminNavigation.js`, rendered by `features/admin-shell/components/AdminSidebar.jsx`.

The navigation config is the canonical menu source used by the Admin sidebar. Items with a `path` are linked to routes; `planned(...)` entries have no path and render as disabled “Soon” items. A route can exist without being shown in the menu, and a menu entry can be planned without an operational route.

| Admin domain / screen group | Current screen component(s) | Route evidence | Workflow responsibility |
|---|---|---|---|
| Overview | AdminDashboard | `/admin` | Admin operational overview |
| Task collections and tasks | HumanActivityManagementPage, TaskManagementHomePage, TaskManagementPage | `/admin/human-activity`, `/admin/human-activity/tasks`, `/admin/human-activity/collections/:collectionId/tasks` | Organize and manage tasks |
| Task AI workspace | TaskAIWorkspacePage | `/admin/human-activity/task-ai/:section` | Generation, execution, planner, prompts, history |
| Classification registry | ClassificationTypeManagementPage, ClassificationTypeGenerationPage | `/admin/human-activity/classification-types[/generate]` | Maintain type definitions |
| Management collections | ClassificationManagementPage | `/admin/human-activity/classifications` | Manage which classification collections exist and their lifecycle |
| Classification records | ProfessionManagementPage, ClassificationCollectionManagementPage | `/admin/human-activity/professions`, explicit management-key routes | Maintain project knowledge records |
| Resource catalogue | TaskResourceCatalogPage | `/admin/human-activity/resources/:resourceType` | Maintain resource inventory by type |
| Resource collection requests | ResourceCollectionRequestsPage | `/admin/human-activity/resource-collection` | Admin receives and handles missing-resource requests |
| AI provider/model lifecycle | ProviderManagementPage | `/admin/provider-management/:moduleId` | Provider/model registry, setup, health and operations |
| Provider setup | ProviderSetupsPage | `/admin/provider-setups` | Configure provider integrations |
| AI profiles | AIProfilesPage | `/admin/ai-profiles` | Configure assistant profiles |
| AI operations/activity | AIOperationsPage, AIActivityManagementPage | `/admin/ai-operations`, `/admin/activity-management` | Operational monitoring and activity |
| AI evaluation | AIEvaluationPage | `/admin/ai-evaluation` | Evaluate outputs and performance |
| Knowledge | KnowledgeManagementPage | `/admin/knowledge` | Admin knowledge management surface |
| Identity and access | UsersPage, RolesPermissionsPage, WorkspacesPage | `/admin/users`, `/admin/roles`, `/admin/workspaces` | Identity, permissions and workspace boundaries |
| Approvals and requests | ApprovalsPage, RequestsPage | `/admin/approvals`, `/admin/requests` | Administrative decision workflows |
| Audit | AuditLogsPage | `/admin/audit-logs` | Traceable activity |
| Security | AdminSecurityPage, EncryptionManagerPage, RedisManagerPage | `/admin/security*` | Security and infrastructure controls |
| Database | DatabaseManagementPage | `/admin/databases*` | Database operations |
| System operations | SystemOperationsPage | `/admin/system-operations` | Platform health and recovery |
| Diagnostics | DiagnosticsPage | `/admin/diagnostics` | Troubleshooting |
| Page management/design system | PageManagementPage, AdminDesignSystemPage | `/admin/page-management`, `/admin/design-system` | Page catalogue and design system |
| Feature catalogue | FeatureManagementPage | `/admin/features` | Feature catalogue |
| Admin settings | AdminSettingsPage under SettingsLayout | `/admin/settings` | Admin preferences and configuration |

### Admin menu design gaps

The source navigation includes planned entries for notification centre, plugin marketplace, connected integrations, workflow automation rules, scheduled jobs, task queue, knowledge indexing/retrieval, data quality, governance/release management and other domains. These have no route in the inspected router when declared through `planned(...)`.

Design rule: show these as **Planned** in the architecture map, not as working pages. The project workflow map route is only Project Workflow Management / architecture mapping; it must not be represented as a workflow automation builder.

## 4. Aether Chat component-to-screen map

**Route:** `/chat`  
**Page:** `frontend/src/features/chat/components/ChatPage.jsx`

### Current screen regions/components confirmed

| Screen region | Current component/state evidence | Workflow connection |
|---|---|---|
| Conversation workspace | ChatPage, message list and conversation state | Chat Assistant, Task Intake, Result Delivery |
| Conversation history | Conversation loading state and secure AI API transport | Conversation continuity |
| Assistant profiles | AI Profiles loaded by ChatPage | AI Profile Configuration |
| Input picker | `inputPickerOpen`, InputAttachmentActions, ScreenInputEnvironment and input environments | Input Intake, File & Screen Input |
| Text/document input | TextMessageInputEnvironment, Txt/Markdown/PlainText/RichDocument input environments | Content Intake, File Processing |
| Attachment preview | AttachmentPreviewContent, preview request/focus refs | File Preview and Result Inspection |
| Message rendering | ChatMessageEnvironment, MarkdownMessage | Result Delivery and readability |
| Knowledge panel | KnowledgeStructuringPanel | Knowledge Acquisition |
| Idea panel | IdeaGenerationPanel | Idea Generation |
| Problem solving | ProblemSolvingPanel import | Problem Solving |
| Research panel | ResearchPanel | Research |
| Decision panel | DecisionPanel | Critical Thinking / Decision Support |
| Goal planning | GoalPlanningPanel | Goal Planning |
| Progress tracking | ProgressTrackingPanel | Progress Tracking |
| Communication | CommunicationPanel | Communication |
| Tool usage | ToolUsagePanel | Tool Usage |
| Aether evolution | SelfImprovementPanel | Self-improvement / Evolution |

### Aether UI design rule

These are **panels and interaction environments inside the Chat page**, not separate routes. The workflow map should represent them as component nodes connected to Chat and the relevant AI ability workflows. A future design may promote a panel to a dedicated workspace only when the user goal, state lifecycle, navigation needs or permissions justify it.

### Missing verification

This source pass confirms imports, local panel state and render conditions. It does not fully inspect each panel's internal controls, service calls or backend contracts. Those must be mapped panel-by-panel before any API or persistence claims are made.

## 5. Task AI workspace component-to-screen map

**Route template:** `/admin/human-activity/task-ai/:section`  
**Page:** `frontend/src/features/human-activity/pages/TaskAIWorkspacePage.jsx`

The page declares exactly five valid section keys in `TABS`:

| Section key | Screen label | Route | Main content/state observed | Workflow links |
|---|---|---|---|---|
| `generation` | AI Generation | `/admin/human-activity/task-ai/generation` | Instruction, domain, area, level, count, preview, collection selection, optional classification context | Task Intake, Task Generation, Classification Context |
| `execution` | AI Execution | `/admin/human-activity/task-ai/execution` | Task selection, prompt selection, additional instructions, ability inputs, assigned AI/resources, execution result and verification | Task Execution, Ability Routing, Quality Gate, Verification, Result Delivery |
| `planner` | Resource Execution Planner | `/admin/human-activity/task-ai/planner` | Resource plan, task readiness, dependency graph, eligible queue, execution sequence and queue actions | Analysis, Planning, Resource Discovery/Resolution, Dependencies & Queue |
| `prompts` | Execution Prompt Management | `/admin/human-activity/task-ai/prompts` | Saved prompt list, create/edit/archive form, execution mode, domain and template | Execution Prompt Management |
| `history` | Execution History | `/admin/human-activity/task-ai/history` | History list, status/search filters, execution detail, provider/model, resource outcomes, snapshots and failed-run retry | Execution History, Learning, Verification |

### Confirmed navigation reconciliation

- `TABS` declares `generation`, `execution`, `planner`, `prompts`, `history`.
- The page uses `useParams()` and validates the current `:section` against this list.
- The Admin navigation config declares matching links for all five sections.
- Therefore the prior route concern about `prompts` is resolved: the router uses a parameterized route and the page explicitly supports the `prompts` key.

### Task AI internal service boundary evidence

The page calls existing API paths for:
- task collections and task lists;
- classification records used as optional generation context;
- execution prompts and execution history;
- per-task resource assignments and AI resource options;
- resource execution plan and execution readiness;
- task activity and dependency graph.

This document records these as observed frontend calls only. Backend implementation, authorization and persistence semantics must be checked against the matching server route/controller/service before asserting full capability.

### Important design distinction

The planner is not merely a “resource selection” screen. It combines task readiness, dependency ordering, resource plan and queue state. The future workflow design should separate its subregions visually while keeping one coherent planner journey:
1. Task scope selection.
2. Dependency and prerequisite analysis.
3. Resource requirements and availability.
4. Readiness decision.
5. Eligible execution queue.
6. Start / pause / resume / complete controls.
7. Execution outcome and history handoff.

## 6. Developer perspective: component map design

The Developer perspective must map the implementation chain for each workflow. It should not imply that every workflow needs a new endpoint or new table.

| Developer layer | What the Workflow Management screen should display | Evidence / validation requirement |
|---|---|---|
| Frontend route | route path, route params, page component, layout shell | React Router source |
| Navigation | visible menu item, grouping, planned/hidden state, alias/redirect | Admin navigation config and sidebar |
| Page composition | page sections, tabs, panels, drawers, modal states | React component source |
| Client state | loading, empty, error, selected, dirty, pending and success states | Component hooks/state and handlers |
| API transport | method/path, request trigger, response use | apiRequest / secure transport call sites |
| Backend route | route mount and middleware | backend route composition |
| Controller | request validation and response mapping | API controller |
| Application service | business rules, authorization, workflow transitions | application service |
| Repository / adapter | persistence or external system boundary | repository/adapter |
| Data model | existing records/relations only where verified | model and migration/schema evidence |
| Events / handoffs | producer, consumer, payload contract, failure/retry | workflow contract and integration tests |
| Tests | unit, integration, route and UI evidence | actual test source/results |

**Developer trace status values:** VERIFIED, PARTIAL, PLANNED, UNVERIFIED, NOT_REQUIRED. Use NOT_REQUIRED when the workflow is purely presentational or uses an existing contract without additional persistence.

## 7. Cross-perspective screen handoff pattern

Every workflow detail should display the three lenses separately, then connect them through a shared handoff strip:

1. **Master Admin — Provides:** data, rules, resources, permissions, approval or operational decision.
2. **Developer — Enables:** UI, API, service, data mapping, adapter, validation and observability.
3. **Aether AI — Consumes / Produces:** context, plan, execution, result, evidence or resource request.
4. **Shared contract — Connects:** input, output, owner, trigger, state, failure path and audit evidence.

Example: Missing resource
- Aether AI: detects a missing capability and emits a resource requirement.
- Shared contract: creates or reuses a resource collection request with required resource type, reason and task reference.
- Master Admin: reviews the request, configures/collects the resource, then marks Done or Cancel.
- Developer: maintains the request UI, API boundary, authorization and state handling.
- Aether AI: re-evaluates readiness after the Admin handoff; it must not silently claim the missing resource is available.

## 8. Workflow detail screen layout proposal

Use one reusable detail layout rather than bespoke pages for every workflow:

- **Header:** workflow name, ID, owner, lifecycle state, last verified source date/version.
- **Purpose:** user/business outcome and boundaries.
- **Pipeline:** numbered stage nodes with inputs and outputs.
- **Three perspectives:** separate Admin / Developer / Aether AI tabs or columns.
- **Components:** page, component, API, service, adapter, data model.
- **Connections:** incoming/outgoing handoffs and dependencies.
- **Resources & data:** required records, tools, providers, permissions.
- **Failure & recovery:** validation errors, missing resources, retry, escalation and manual decisions.
- **Evidence:** source file references, tests, API contract evidence and verification status.
- **Impact map:** upstream/downstream workflows affected by a change.

### Interaction rules

- Selecting a workflow highlights its direct connections; indirect impact paths remain visually distinct.
- Selecting a stage reveals its component/API/service evidence without leaving the architecture context.
- A route link opens the actual page only when the route is verified.
- Planned or unverified screens are labelled as such and are not clickable as if operational.
- Changing a filter must not erase the selected workflow context.
- Motion should clarify direction, ownership and state transitions; avoid continuous decorative movement on dense diagrams.
- Provide a compact mobile vertical pipeline and preserve perspective separation.

## 9. Component mapping coverage status

| Area | Evidence coverage | Remaining work |
|---|---|---|
| Workflow Management page | Component-level source inspected | Map remaining JSX panels and source graph interactions into named screen regions |
| Three perspective workspace | Perspective definitions and classification trace inspected | Complete per-workflow Developer/Admin/AI subflow inventory |
| Task AI workspace | All five valid sections confirmed | Map detailed field/action/API/backend contract per section |
| Admin navigation | Canonical config and sidebar behavior inspected | Compare all route-backed menu entries with actual router, including dynamic page metadata and hidden/custom menu behavior |
| Aether Chat | Main panels and input/render components inspected | Inspect each panel's internal state, API calls, permission and persistence boundary |
| Admin classification | Existing detailed verified trace is embedded in WorkflowPerspectiveWorkspace | Reconcile all 20 data domains and record lifecycle screens |
| Remaining workflows | Route-level mapping exists in prior reconciliation | Inspect component internals and backend contracts in prioritized groups |

## 10. Next design-only pass

Recommended next sequence:
1. **Admin Data Domain Screen Mapping:** all 20 classification domains, management collections, type registry, relationships and AI context consumption.
2. **Resource & Provider Screen Mapping:** providers/models, provider setup, resource catalogue, assignments, missing-resource requests and Done/Cancel lifecycle.
3. **Aether Chat Panel Mapping:** each ability panel, inputs, outputs, state, API calls and file handling.
4. **Workflow Component/API/Backend Evidence Matrix:** source trace for each high-priority workflow, only where server-side behavior is actually required.
5. **End-to-end screen journey validation:** entry → handoff → action → result → evidence → recovery across the three perspectives.

**Completion boundary:** this document is a source-backed component-to-screen design layer. It does not certify every UI action or backend workflow as complete and does not authorize implementation.
