# Aether Workflow Route-to-Screen Reconciliation

## Purpose and boundary

This is a **design-only source reconciliation** for Workflow Management. It compares the proposed 53 workflow screen journeys with the route declarations and workflow registry present on branch `architecture-improvement`.

It does not add pages, routes, APIs, tables, permissions, or runtime behavior. A route proves that React Router declares an entry point; it does **not** prove every proposed screen, action, API contract, or backend capability is complete.

## Source evidence inspected

| Source | What it establishes |
|---|---|
| `frontend/src/routes/index.jsx` | Actual React Router declarations, lazy page imports, Admin route nesting and route parameters |
| `frontend/src/config/aetherWorkflowRegistry.js` | 53 workflow IDs, declared entrypoints, implementation status labels, components and dependencies |
| `frontend/src/features/admin-shell/pages/WorkflowManagementPage.jsx` | Existing Workflow Management architecture-pipeline page and its code-managed project map |
| `frontend/src/features/admin-shell/components/WorkflowPerspectiveWorkspace.jsx` | Existing Admin / Developer / Aether perspective workspace and the source-trace presentation |
| `docs/AETHER_WORKFLOW_SCREEN_JOURNEY_DESIGN.md` | Proposed screen journeys for all 53 workflows |

**Important distinction:** the workflow registry is code-managed architecture metadata. Its `IMPLEMENTED`, `PARTIAL` and `PLANNED` labels are not independent runtime health checks. The route table below uses these evidence labels:

- **DIRECT ROUTE** — a matching route path is declared and resolves to a named page component.
- **PARAMETERIZED ROUTE** — a declared route template accepts a workflow section/resource/record key; the concrete screen depends on that parameter.
- **SHARED ENTRY** — the workflow is reached through a common surface such as Chat or the task execution workspace; there is no dedicated workflow route established here.
- **ROUTE MISMATCH** — the registry declares an entrypoint that is not declared in the inspected router, or the route is only a broader placeholder.
- **NO DEDICATED ROUTE** — no dedicated route for the workflow is established by the inspected route declarations.
- **ROUTE DECLARED; SCREEN SCOPE PARTIAL** — a page route exists, but it should not be mistaken for the full proposed journey.

## 1. Experience boundary confirmed by routes

- **Aether-facing entry:** `/chat` is declared outside the Admin route tree and loads the Chat page.
- **Master Admin entry:** `/admin/*` is nested under `AdminAccessRoute`, which wraps protected access and `MasterAdminRoute`; most Admin pages are then nested under `AdminLayout`.
- **Developer perspective:** the current Workflow Management workspace includes a Developer perspective in its component design, but the inspected router does not establish a separate Developer application shell or a dedicated Developer route. Treat it as an architecture-inspection perspective within Workflow Management until a separate route is deliberately designed.
- **Shared workflows:** shared means a cross-experience contract. It does not imply one combined Aether/Admin screen.

## 2. Workflow-to-route matrix (53 workflows)

| # | Workflow ID | Owner | Declared route / entrypoint evidence | Reconciliation |
|---:|---|---|---|---|
| 1 | `chat-assistant` | Aether AI | `/chat` → ChatPage | **DIRECT ROUTE** — Aether entry exists; proposed response/artifact/history sub-screens need component-level reconciliation. |
| 2 | `task-intake` | Aether AI | `/admin/human-activity/tasks`; `/admin/human-activity/task-ai/generation` | **DIRECT + PARAMETERIZED** — task home and Task AI section route exist; confirm which intake steps are distinct screens versus internal states. |
| 3 | `task-generation` | Aether AI | `/admin/human-activity/task-ai/:section` with section `generation` | **PARAMETERIZED ROUTE** — shared Task AI workspace; candidate preview, validation and save steps are not separate routes by evidence. |
| 4 | `task-analysis-decomposition` | Aether AI | `/admin/human-activity/task-ai/:section` with section `execution` | **PARAMETERIZED ROUTE** — analysis is represented through the execution workspace entry; dedicated analysis screen not established. |
| 5 | `execution-planning` | Aether AI | `/admin/human-activity/task-ai/:section` with section `planner` | **PARAMETERIZED ROUTE** — planner section is a route parameter, not a standalone page route. |
| 6 | `resource-discovery` | Aether AI | `/admin/human-activity/task-ai/:section`; `/admin/human-activity/resources/:resourceType` | **PARAMETERIZED ROUTES** — planner and resource catalogue entry points exist; discovery journey details need component mapping. |
| 7 | `resource-resolution` | Aether AI | Task AI `planner` and `execution` sections | **PARAMETERIZED ROUTE** — readiness is part of the task workspace journey; no separate readiness route established. |
| 8 | `resource-collection` | Shared | `/admin/human-activity/resource-collection` → ResourceCollectionRequestsPage | **DIRECT ADMIN ROUTE** — Admin request queue entry exists; Aether-side blocked/waiting presentation is not separately established by this route. |
| 9 | `task-execution` | Aether AI | Task AI `execution` section | **PARAMETERIZED ROUTE** — execution workspace exists as a section; each execution stage is not a separate route. |
| 10 | `ability-routing` | Aether AI | Task AI `execution` section | **SHARED ENTRY** — routed through execution workspace; no dedicated ability-routing route. |
| 11 | `optional-abilities` | Aether AI | `/chat`; Task AI `execution` section | **SHARED ENTRY** — ability surface is shared with Chat/execution; no dedicated ability catalogue route proven here. |
| 12 | `output-quality` | Aether AI | Task AI `execution` section | **SHARED ENTRY** — quality gate is a pipeline stage, not a dedicated route. |
| 13 | `execution-verification` | Aether AI | Task AI `execution` and `history` sections | **PARAMETERIZED ROUTE** — verification/history entry exists within the Task AI workspace; evidence-detail sub-screen remains to be mapped. |
| 14 | `result-delivery` | Aether AI | Task AI `execution` and `history` sections; `/chat` | **SHARED ENTRY** — result is surfaced from task execution/history and Chat; no separate delivery route. |
| 15 | `execution-learning` | Aether AI | Task AI `history` section | **PARAMETERIZED ROUTE** — history is an entry point; a distinct learning inbox/retention screen is not established. |
| 16 | `self-improvement` | Shared | Task AI `execution`; `/admin/ai-evaluation` | **SHARED ENTRY** — evaluation route exists; full proposal/review/evolution journey spans both perspectives and needs detailed route mapping. |
| 17 | `task-dependencies-queue` | Aether AI | `/admin/human-activity/tasks`; Task AI `planner` | **DIRECT + PARAMETERIZED** — task home and planner exist; dedicated dependency graph/queue screen not proven. |
| 18 | `execution-prompts-history` | Shared | Registry declares Task AI `prompts` and `history` | **ROUTE MISMATCH** — `history` is covered by `/admin/human-activity/task-ai/:section`; the inspected router does not declare a separate `prompts` route/section mapping. Verify whether `prompts` is supported by the page component. |
| 19 | `provider-model-lifecycle` | Master Admin | `/admin/provider-management`; `/admin/provider-management/:moduleId` | **DIRECT + PARAMETERIZED** — ProviderManagementPage is routed; registry's `/admin/provider-management/models` resolves through `:moduleId`. |
| 20 | `knowledge-acquisition` | Aether AI | `/admin/knowledge`; `/chat` | **SHARED ENTRY** — Admin knowledge page and Chat exist; separate Aether acquisition/drafting journey is not proven as its own route. |
| 21 | `classification-management` | Master Admin | `/admin/human-activity/classifications`; `/admin/human-activity/classification-types`; multiple management-key routes | **DIRECT ROUTES** — classification workspace, type management and individual management collections are declared. |
| 22 | `ai-profile-configuration` | Master Admin | `/admin/ai-profiles` | **DIRECT ROUTE** — AI profiles page exists. |
| 23 | `ai-operations-monitoring` | Master Admin | `/admin/ai-operations`; `/admin/activity-management` | **DIRECT ROUTES** — operations and activity pages exist; telemetry coverage still requires source/runtime validation. |
| 24 | `ai-evaluation` | Shared | `/admin/ai-evaluation` | **DIRECT ADMIN ROUTE** — evaluation page exists; Aether-side feedback/result presentation remains a separate journey. |
| 25 | `identity-access` | Shared | `/login`; `/admin/users`; `/admin/roles`; `/admin/workspaces` | **DIRECT ROUTES** — sign-in and Admin identity/workspace surfaces are declared; actual permission coverage must be checked per protected action. |
| 26 | `approval-governance` | Shared | `/admin/approvals`; resource collection route | **DIRECT ROUTES** — approval page and resource queue are declared; do not conflate general approvals with the simpler Done/Cancel resource request lifecycle. |
| 27 | `audit-activity` | Master Admin | `/admin/audit-logs`; `/admin/activity-management` | **DIRECT ROUTES** — audit and AI activity pages exist. |
| 28 | `storage-file-attachments` | Shared | `/storage`; `/chat` | **DIRECT ROUTES** — storage page and Chat attachment entry exist; file-processing operation coverage is a separate workflow. |
| 29 | `notifications` | Master Admin | Registry declares `/admin` | **ROUTE DECLARED; SCREEN SCOPE PARTIAL** — Admin dashboard route exists; a dedicated notification centre route is not declared in the inspected router. |
| 30 | `database-operations` | Master Admin | `/admin/databases` and nested database paths | **DIRECT ROUTES** — several paths resolve to DatabaseManagementPage; each path's actual supported operation must be checked before design labels imply capability. |
| 31 | `knowledge-store` | Shared | `/admin/knowledge`; `/chat` | **SHARED ENTRY** — knowledge page and Chat exist; reusable indexed retrieval lifecycle is not established by route presence. |
| 32 | `idea-generation` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — capability is reached through Chat/execution; no dedicated idea-generation route. |
| 33 | `problem-solving` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — capability is reached through Chat/execution; no dedicated problem-solving route. |
| 34 | `research` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — capability is reached through Chat/execution; no dedicated research route. |
| 35 | `critical-thinking` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — capability is reached through Chat/execution; no dedicated critical-thinking route. |
| 36 | `goal-planning` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — capability is reached through Chat/execution; no dedicated goal-planning route. |
| 37 | `progress-tracking` | Aether AI | `/chat`; `/admin/human-activity/tasks` | **SHARED ENTRY** — Chat and task management are entry points; no distinct progress timeline route established. |
| 38 | `communication` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — capability is reached through Chat/execution; no dedicated communication route. |
| 39 | `tool-usage` | Aether AI | `/chat`; `/admin/human-activity/resources/:resourceType` | **SHARED + PARAMETERIZED** — Chat and resource catalogue routes exist; tool execution workbench is not a dedicated route. |
| 40 | `content-creation` | Aether AI | `/chat`; Task AI `execution` | **SHARED ENTRY** — shared workbench entry only; complete content-production journey remains partial in the registry. |
| 41 | `software-development` | Aether AI / Developer | Task AI `execution`; Workflow Management | **SHARED ENTRY** — execution and architecture inspection surfaces exist; no dedicated Developer workbench route. |
| 42 | `professional-capabilities` | Aether AI | `/admin/human-activity/classifications`; `/admin/human-activity/tasks` | **SHARED ENTRY** — Admin context and task entry exist; professional capability journey is planned and has no dedicated Aether route. |
| 43 | `advanced-aether` | Shared | `/admin/ai-evaluation`; `/admin/workflow-management` | **DIRECT + SHARED ENTRY** — evaluation and Workflow Management routes exist; coordinated release/rollout journey remains partial. |
| 44 | `security-management` | Master Admin | `/admin/security`; `/admin/security/encryption`; `/admin/security/redis` | **DIRECT ROUTES** — security and sub-pages are declared. |
| 45 | `diagnostics` | Master Admin | `/admin/diagnostics` | **DIRECT ROUTE** — diagnostics page is declared. |
| 46 | `system-monitoring` | Master Admin | `/admin/system-operations` | **DIRECT ROUTE** — system operations page is declared; recovery actions require individual authorization/evidence review. |
| 47 | `provider-setup` | Master Admin | `/admin/provider-setups`; `/admin/provider-management/:moduleId` | **DIRECT + PARAMETERIZED** — provider setup and provider integration entry points exist. |
| 48 | `admin-settings` | Master Admin | `/admin/settings` | **DIRECT ROUTE** — settings page is nested under SettingsLayout rather than the ordinary AdminLayout. |
| 49 | `page-navigation-management` | Master Admin | `/admin/page-management`; `/admin/design-system` | **DIRECT ROUTES** — pages exist; dynamic route/menu configuration is explicitly not proven by route presence. |
| 50 | `feature-management` | Master Admin | `/admin/features` | **DIRECT ROUTE** — feature catalogue page is declared. |
| 51 | `plugin-integration` | Master Admin / Shared | Registry declares `/admin` | **ROUTE MISMATCH** — Admin dashboard exists, but a dedicated plugin/integration catalogue route is not declared. Registry status is PLANNED. |
| 52 | `workflow-automation` | Master Admin / Shared | Registry declares `/admin/workflow-management` and `/admin/system-operations` | **ROUTE MISMATCH** — those routes lead to architecture management and system operations; no automation builder/run-history route is declared. Registry status is PLANNED. |
| 53 | `file-processing` | Aether AI / Shared | `/chat`; `/storage` | **SHARED ENTRY** — Chat and storage are entry points; format-specific processing workbench is not established as a dedicated route. Registry status is PLANNED. |

## 3. Confirmed route and screen inventory

### Aether-facing routes

| Route | Page component | Notes |
|---|---|---|
| `/chat` | Chat feature lazy entry | Main Aether user-facing route outside the Admin route tree |
| `/storage` | StorageManagementPage | Protected storage surface |
| `/settings` | UserSettingsPage | Protected user settings |
| `/settings/ai-autonomy` | TaskAIAutonomySettingsPage | Protected user autonomy settings |

### Master Admin routes

| Route family | Page component / route behavior |
|---|---|
| `/admin` | AdminDashboard under AdminLayout |
| `/admin/workflow-management` | WorkflowManagementPage |
| `/admin/human-activity` | HumanActivityManagementPage |
| `/admin/human-activity/tasks` | TaskManagementHomePage |
| `/admin/human-activity/task-ai/:section` | TaskAIWorkspacePage |
| `/admin/human-activity/resources/:resourceType` | TaskResourceCatalogPage |
| `/admin/human-activity/classifications` | ClassificationManagementPage |
| `/admin/human-activity/professions` | ProfessionManagementPage |
| `/admin/human-activity/:managementKey` (explicit keys listed in router) | ClassificationCollectionManagementPage |
| `/admin/human-activity/classification-types` | ClassificationTypeManagementPage |
| `/admin/human-activity/classification-types/generate` | ClassificationTypeGenerationPage |
| `/admin/human-activity/collections/:collectionId` | CollectionCategoriesPage |
| `/admin/human-activity/collections/:collectionId/tasks` | TaskManagementPage |
| `/admin/provider-management`, `/admin/provider-management/:moduleId` | ProviderManagementPage |
| `/admin/provider-setups` | ProviderSetupsPage |
| `/admin/ai-profiles` | AIProfilesPage |
| `/admin/approvals` | ApprovalsPage |
| `/admin/human-activity/resource-collection` | ResourceCollectionRequestsPage |
| `/admin/roles`, `/admin/users`, `/admin/workspaces` | Identity and workspace pages |
| `/admin/security` and subroutes | AdminSecurityPage / EncryptionManagerPage / RedisManagerPage |
| `/admin/databases` and subroutes | DatabaseManagementPage |
| `/admin/system-operations` | SystemOperationsPage |
| `/admin/ai-operations` | AIOperationsPage |
| `/admin/activity-management` | AIActivityManagementPage |
| `/admin/ai-evaluation` | AIEvaluationPage |
| `/admin/knowledge` | KnowledgeManagementPage |
| `/admin/diagnostics` | DiagnosticsPage |
| `/admin/page-management` | PageManagementPage |
| `/admin/design-system` | AdminDesignSystemPage |
| `/admin/features` | FeatureManagementPage |
| `/admin/requests` | RequestsPage |
| `/admin/audit-logs` | AuditLogsPage |
| `/admin/settings` | AdminSettingsPage under SettingsLayout |

The router also declares redirects: `/providers` → `/admin/provider-management/providers`, `/admin/ai-providers` → the same provider management destination, and `/admin/ai-activity` → `/admin/activity-management`.

## 4. Reconciliation findings and design decisions

### A. One Task AI route carries several workflows

The route `/admin/human-activity/task-ai/:section` is a shared parameterized workspace. It can host generation, planner, execution, history and potentially prompt-related work, but route declaration alone does not confirm which section values the page actually supports. The next source pass must inspect TaskAIWorkspacePage's section registry and internal navigation before declaring section coverage complete.

### B. Workflow registry entrypoints are not all real routes

Examples requiring correction or explicit classification:
- `/admin/human-activity/task-ai/prompts` is not a literal route; it is only reachable if the `:section` route accepts `prompts`.
- `/admin/notifications` is not declared; the registry currently points to the broad `/admin` dashboard.
- `/admin/workflow-management` is a real architecture map route, not a workflow automation builder.
- `/admin` is not evidence of a plugin catalogue or dedicated notification centre.
- `/admin/provider-management/models` is accepted syntactically by `:moduleId`; the module's supported values still need page-level verification.

### C. Dedicated screens versus pipeline stages

Aether abilities and internal stages (ability routing, quality gate, verification, result delivery, idea generation, research and similar capabilities) should not automatically become 1-page-per-ability. Prefer a shared task/Chat workbench with a workflow detail panel, unless a genuinely distinct user goal requires a separate page. The workflow graph should show the logical stage and its owning workflow even when several stages share one route.

### D. Developer perspective boundary

Keep the Developer perspective independently filterable and explainable in Workflow Management. Do not present the existing perspective panel as a complete developer product shell. A separate Developer navigation/shell is a design decision for a later architecture review, not an assumption to implement now.

### E. Master Admin project-data journey

Classification, provider/model, resource catalogue and task-management routes are actual Admin entry points. Their relationship to Aether context consumption must be represented as cross-workflow contracts. Admin-owned data management must remain separate from Aether's user-facing task journey.

## 5. Gaps to resolve in the next design pass

1. Inspect `TaskAIWorkspacePage` and its section navigation to verify allowed `:section` values, especially `prompts`, `planner`, `generation`, `execution` and `history`.
2. Inspect the Admin navigation registry/sidebar to reconcile visible menu labels and links against the router, including hidden routes and aliases.
3. Inspect each lazy page's internal tabs/drawers to map proposed sub-screens to actual components without inventing routes.
4. Inspect Chat's internal interaction model to map attachment, result, ability and history states.
5. Inspect backend API contracts only for the route journeys that need durable state, authorization, shared data or server-side work. Do not add endpoints or tables just to satisfy the diagram.
6. Update the workflow registry's declared entrypoints only after the page-level evidence has been checked.
7. Mark all unsupported journeys as design gaps; do not mark them operationally available based only on a route.

## 6. Completion status

- [x] Router source inspected on `architecture-improvement`.
- [x] Workflow registry inspected on `architecture-improvement`.
- [x] Existing Workflow Management page and perspective workspace inspected.
- [x] All 53 registered workflows assigned a route reconciliation status.
- [ ] Parameterized Task AI section values verified against page internals.
- [ ] Admin navigation registry reconciled against route declarations.
- [ ] Internal component-level sub-screen map completed.
- [ ] Backend contracts and permissions mapped where required.
- [ ] Cross-workflow handoff coverage validated against actual page journeys.

**This is a source-backed route reconciliation, not a claim that all 53 workflow journeys are implemented. No product implementation was performed or authorized.**
