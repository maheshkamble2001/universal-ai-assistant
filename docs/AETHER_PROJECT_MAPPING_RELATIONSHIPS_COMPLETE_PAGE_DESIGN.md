# Aether Project Mapping & Relationships — Complete Page Design Blueprint

## 1. Purpose and scope

This document defines the complete design target for the existing **Aether Project Mapping & Relationships** page, currently rendered by `frontend/src/features/admin-shell/pages/WorkflowManagementPage.jsx`.

The page is the central project-understanding workspace. It must explain the complete Aether project as connected workflows, sub-workflows, perspectives, data domains, resources, technical implementation boundaries and cross-workflow relationships.

**Current scope: design and mapping only.** Do not implement frontend/backend changes, routes, APIs, database tables, migrations, runtime workflow changes or deployments as part of this design pass.

The page is an architecture/design map, not an operational workflow engine. Do not represent static registry metadata as live tasks, current provider health, live execution telemetry or persisted operational records.

## 2. Core experience principle

**One project map, three independently understandable perspectives, connected by explicit relationships.**

1. **Master Admin** — what project information, classifications, resources, providers, permissions, configurations and governance actions Admin owns.
2. **Developer** — what must be built or maintained: frontend, backend, APIs, services, data contracts, persistence, integrations, security, observability and tests.
3. **Aether AI** — how Aether understands a request, uses permitted context, plans, discovers capabilities, resolves resources, executes, validates, delivers and learns.

The perspectives must not be merged into one role or UI journey. Shared contracts connect their work without merging their navigation, ownership or visual experience.

## 3. Existing page baseline

### Existing source-backed elements

- Route is registered under the protected Admin route tree as `workflow-management`.
- Page component: `WorkflowManagementPage.jsx`.
- Workflow inventory: `frontend/src/config/aetherWorkflowRegistry.js`.
- Static architecture graph: `frontend/src/config/aetherProjectMap.js`.
- Ownership registry: `frontend/src/config/aetherExperienceOwnership.js`.
- Micro-flow inventory: `frontend/src/config/aetherWorkflowMicroFlows.js`.
- Perspective detail component: `WorkflowPerspectiveWorkspace.jsx`.
- Existing page has an Architecture Pipeline, experience/area filters, selectable graph nodes, entity inspector, direct relationships, search, impact analysis, registry coverage audit and a copyable change proposal.
- Perspective workspace has Master Admin, Developer and Aether AI tabs and uses micro-flow/admin/developer mapping data when available.
- Existing page currently presents static code-managed architecture metadata; it does not query operational database records.

### Current design limitations to address

- The graph groups entities by type and can become visually dense; it does not yet communicate the whole project journey as a readable pipeline of smaller connected flows.
- Selecting a workflow reveals a perspective workspace, but the page needs a consistent full-detail structure for every workflow and all three perspectives.
- Relationship labels exist, but users need a clearer explanation of why a connection exists, what crosses it, who owns each side and what happens next.
- A user needs to navigate from project overview to domain, workflow, micro-step, dependency, screen, API, component and impact without losing context.
- Coverage audit must distinguish missing mapping from genuinely unimplemented functionality and from a source area not yet inspected.
- Proposed/verified/source-derived information needs consistent visual provenance; static registry status must not be mistaken for independently verified runtime status.

## 4. Page information architecture

The page should have one persistent project context and the following primary workspace modes:

1. **Project Overview** — Aether at the centre; major domains and experience boundaries.
2. **End-to-End Pipeline** — ordered project journeys and connected sub-flows.
3. **Perspective Explorer** — Master Admin / Developer / Aether AI lenses for the selected flow.
4. **Relationship Explorer** — incoming/outgoing connections, handoffs and shared dependencies.
5. **Domain Explorer** — project data and capability domains, including all classification families.
6. **Implementation Map** — screens, routes, components, APIs, services, persistence and tests.
7. **Impact & Dependency Analysis** — direct and indirect potential impacts.
8. **Coverage & Design Audit** — mapped, verified, proposed, partial and unmapped areas.
9. **Change Proposal** — review-only proposal artifact; no auto-save or auto-apply.

These are workspace modes within this page, not new application routes. The default landing view should be the End-to-End Pipeline, with the Project Overview one click away.

## 5. Main page composition

### A. Persistent project header

- Title: **Aether Project Mapping & Relationships**.
- Short purpose: understand how every project area, workflow and implementation boundary connects.
- Project mission: **मानवाचे ज्ञान, कौशल्ये, क्षमता आणि विकास.**
- Show registry/map version and source provenance.
- Show the three perspective filters as distinct options.
- Provide global search across workflow names, micro-steps, domains, components, APIs and relationship labels.
- Provide a compact legend for ownership, relationship type and evidence status.

### B. Project navigation rail

A compact navigation rail groups the workspace modes above. It must preserve selected project, workflow and selected perspective when switching modes.

### C. Main canvas

The centre is the primary visual workspace. It must support:
- project-level overview;
- domain-level pipeline;
- workflow-level micro-flow;
- selected-step detail;
- cross-workflow relationship overlay;
- perspective-specific overlay.

Use a readable left-to-right or top-to-bottom pipeline with grouped stages. Do not place every entity in a single flat graph at once.

### D. Context inspector

A right-side inspector shows details for the currently selected project/domain/workflow/step/relationship:
- purpose and outcome;
- owner and perspective;
- entry conditions;
- inputs and outputs;
- ordered steps and decisions;
- connected workflows;
- screens/routes/components/APIs/services;
- data and resource dependencies;
- permissions and safety constraints;
- evidence/provenance and unresolved gaps;
- next and previous workflow handoffs.

The inspector must not repeat the entire node label and summary already visible on the canvas.

### E. Responsive behaviour

- Desktop: navigation rail + large canvas + contextual inspector.
- Tablet: collapsible navigation and inspector drawer.
- Mobile: stacked flow stages with a sticky perspective selector; detail opens as a full-height sheet.
- Graph interactions must have an accessible list/stepper alternative. Never make drag/pan the only way to inspect a flow.

## 6. Project-level pipeline

The top-level map must present the project as a set of connected domains, not one falsely linear execution chain.

### Core project layers

1. **Human & Work Context**
   - Human identity: professions, roles, designations, skills, expertise.
   - Work context: categories, responsibilities, departments, businesses, industries.
   - Purpose and requirements: requirements, goals, objectives, projects, clients.
   - Execution context: processes, workflows, locations, resources, tools.
2. **Aether AI Experience**
   - Chat and user entry.
   - Task intake and understanding.
   - Task generation and management.
   - Analysis and decomposition.
   - Planning and resource resolution.
   - Ability routing and execution.
   - Quality, evidence, verification and result delivery.
   - Learning, knowledge and evolution.
3. **Master Admin Experience**
   - Classification/project data management.
   - Provider/model lifecycle and setup.
   - Resource catalogue and assignment governance.
   - AI profiles and configuration.
   - AI operations, monitoring and diagnostics.
   - Security, identity, access and approvals.
   - Audit, storage, database and platform operations.
4. **Shared Contracts**
   - Identity and access contracts.
   - Classification/task reference contracts.
   - Resource collection requests.
   - Provider/model capability and runtime adapter contracts.
   - Storage and file contracts.
   - Knowledge and evaluation contracts.
   - Execution history and prompt contracts.
   - Controlled evolution/review contracts.
5. **Technical Foundation**
   - Frontend routes and components.
   - Backend router mounts and application services.
   - Repositories and data models.
   - Provider/resource adapters.
   - Storage, database and infrastructure dependencies.
   - Audit, tests and observability.

The top-level view shows cross-domain relationships and entry points. It must not imply that all Admin data must be activated before Aether can generate a task. Tasks may exist without collection/category context and be linked later where supported.

## 7. Three perspective designs

Every registered workflow must have all three perspective descriptions, even if one perspective has no direct action. In that case explicitly state **No direct ownership/action; dependency only** instead of inventing work.

### A. Master Admin perspective

For each workflow show:

1. What Admin is responsible for and why.
2. Project data/domain records to create or maintain.
3. Resource/provider/model/utility/tool configuration needed.
4. Relationships and data-quality checks.
5. Permissions, sharing, approvals and governance.
6. What Aether consumes from the Admin-managed boundary.
7. Admin screen(s) and verified route(s).
8. What event/request is received from Aether.
9. Admin actions and resulting handoff state.
10. Operational/audit evidence and unresolved gaps.

Admin actions should be written as concrete verbs: create, review, classify, relate, configure, provision, assign, enable, disable, approve, reject, complete, cancel, monitor, diagnose.

### B. Developer perspective

For each workflow show:

1. User/administrator outcome and acceptance criteria.
2. Frontend entry screen and components.
3. State model, transitions and UI states.
4. Backend route/controller/application service/repository path where source-backed.
5. Data contract and persistence boundary.
6. Integrations/adapters and dependency contracts.
7. Authorization and ownership checks.
8. Validation, error handling and recovery.
9. Audit/telemetry requirements.
10. Unit, integration, contract and end-to-end tests.
11. Existing implementation evidence.
12. Missing implementation or source-inspection gaps.

Do not mandate backend work for presentation-only behaviour. Use backend only where persistence, authorization, shared state, secure processing, provider/tool integration, server-side operations or audit genuinely requires it. Reuse existing APIs and tables; do not invent new routes or schema as a design shortcut.

### C. Aether AI perspective

For each workflow show:

1. Trigger / user intent.
2. Intent understanding and constraints.
3. Permitted context and classification references.
4. Decision points and alternate paths.
5. Planning and decomposition.
6. Ability/resource selection.
7. Execution sequence and intermediate outputs.
8. Quality checks and evidence.
9. Result delivery and user-visible state.
10. Learning signals and follow-up.
11. Blocked, partial, failed, retry and cancellation paths.
12. What requires Admin handoff versus what Aether can do independently.

Aether's main AI/core utilities must remain independent from task-assigned resources. Follow the Hybrid Policy: prefer task-assigned resources, then explicitly eligible configured resources; do not silently substitute an unavailable user-selected provider/model. Missing resource families should route to an Admin Resource Collection Request rather than asking the end user by default.

## 8. Workflow detail template

Every workflow node opens the same structured detail template:

- **Purpose** — why the workflow exists.
- **Outcome** — what a completed flow produces.
- **Owner** — Aether AI, Master Admin or Shared contract.
- **Entry** — trigger, screen and preconditions.
- **Pipeline** — ordered micro-steps.
- **Decision branches** — conditions, choices and destinations.
- **Inputs** — user data, Admin data, context and resource inputs.
- **Outputs** — result, records, evidence or handoff envelope.
- **Admin perspective** — Admin actions and data responsibilities.
- **Developer perspective** — source-backed technical implementation path and work.
- **Aether perspective** — AI reasoning/operation path.
- **Relationships** — upstream, downstream and shared dependencies.
- **Screens** — route/page/component references.
- **Technical trace** — API/service/repository/model/integration/test references.
- **States** — idle, ready, in progress, waiting, blocked, partial, failed, cancelled, completed, archived where relevant.
- **Recovery** — retry, revise, resume, re-plan, cancel or escalate.
- **Evidence** — verified source references, registry-only metadata, proposed mapping or unknown.
- **Open questions** — specific gaps requiring further inspection.

## 9. Complete workflow inventory placement

Keep the stable workflow IDs in `aetherWorkflowRegistry.js`. Place every registered flow in the page and make it discoverable through the pipeline, catalogue and search.

### Aether AI-owned workflows

- Core AI Assistant / Chat.
- Task Intake & Understanding.
- AI Task Generation.
- Task Analysis & Decomposition.
- Execution Planning.
- Resource Discovery.
- Resource Resolution & Readiness.
- Task Execution.
- Aether Ability Routing.
- Optional AI Abilities.
- Output Quality Gate.
- Execution Evidence & Verification.
- Task Result Delivery.
- Execution Learning.
- Task Dependencies & Execution Queue.
- Knowledge Acquisition & Drafting.
- Idea Generation.
- Problem Solving.
- Research.
- Critical Thinking.
- Goal Planning.
- Progress Tracking.
- Communication.
- Tool Usage.
- Content Creation.
- Professional Capabilities.
- Universal File Processing.

### Master Admin-owned workflows

- AI Provider & Model Lifecycle.
- Provider Setup & Integration.
- Human Activity & Classification Management.
- AI Profiles & Assistant Configuration.
- AI Operations & Usage Monitoring.
- Approvals & Protected Change Governance.
- Audit & Activity Recording.
- Admin Notifications.
- Database Connectivity & Operations.
- Application Diagnostics.
- System Monitoring & Recovery.
- Security & Encryption Management.
- Admin System Configuration.
- Feature & Capability Management.
- Admin Page & Navigation Management.
- Plugins & External Integrations.
- Workflow Automation & Scheduled Operations.

### Shared contracts/capabilities

- Resource Collection Requests.
- Aether Self-improvement & Evolution.
- AI Evaluation & Performance Review.
- Advanced Aether Evolution.
- Execution Prompts & History.
- Identity, Roles & Workspace Access.
- Storage & Chat File Attachments.
- Knowledge Store & Retrieval.
- Software & Development Capability Area.

The list above is the current 53-flow inventory snapshot. Keep current registry status as a source snapshot only; do not present every item as runtime-verified merely because it appears in the registry.

## 10. End-to-end pipeline compositions

Show these as connected flow maps with explicit branch nodes. They are design compositions; mark source-backed edges separately from proposed edges.

### A. User asks Aether to do work

User entry → Chat → Task Intake & Understanding → optional task creation/generation → Analysis → Decomposition → Dependency/Queue planning → Execution Planning → Resource Discovery → Resource Resolution & Readiness.

Branches:
- Ready → Ability Routing → Execution.
- Optional resource/capability not required → continue without it.
- Missing resource → create/reuse Resource Collection Request → Aether waiting state + independent Admin request journey.
- Admin marks request Done → Aether re-reads request/resource eligibility → re-resolves readiness → re-plans if necessary.
- Admin cancels request → Aether shows blocked/cancelled dependency and offers a safe next step.
- Explicit user-selected provider/model unavailable → blocked selection state; no silent substitution.
- Task may be generated without collection/category and linked to classification later.

### B. Execution and result

Ready plan → Queue eligibility → Execute step/wave → Capture output/evidence → Output Quality Gate → Evidence Verification → Result Delivery → Execution History → eligible Learning signals.

Branches:
- Step success → next dependency-ready step.
- Step partial → preserve completed work and identify remaining steps.
- Step failure → classify recoverable/non-recoverable, retry or re-plan where safe.
- Quality failure → revise/retry with bounded attempts or return a clear limitation.
- Evidence insufficient → do not claim verified completion.
- User cancellation → stop safe future work and preserve accurate completed/partial state.

### C. Admin data to Aether context

Admin creates/maintains classification records → validates visibility/status/relationships → optional explicit task link or user-reviewed suggestion → task relationship persists through supported contract → Aether loads only allowed linked context → understanding/planning consumes bounded references.

No automatic task link from a suggestion. No assumption that a classification record grants permission.

### D. Admin provider/resource lifecycle

Provider Setup → Provider/Model Registry → secure credential/configuration validation → model capability and adapter eligibility → authorized activation/assignment/sharing → Resource Resolver reads eligible resources → task readiness and execution.

Health, quota and telemetry are shown only when sourced from actual operational data. Admin-owned resources are not globally shared by default.

### E. Resource request round trip

Aether detects missing provider/model/utility/functionality/tool/API/library/knowledge source/environment/infrastructure/setup or future resource family → creates/reuses request with need and task context → Admin sees it in separate Admin workspace → Admin provisions/configures through the correct management page → Admin marks Done or Cancel → Aether rechecks readiness and resumes or presents blocker.

Keep the request lifecycle intentionally simple: Pending → Done or Cancelled. Do not introduce a verification workflow or additional user questions by default.

### F. Evaluation and controlled evolution

Execution/feedback → Learning signal → Evaluation → Improvement candidate → scope/impact analysis → proposal/patch review → manual governance → manual deployment authority. Aether can propose; it must not self-deploy.

## 11. Relationship system

The page must make relationship types understandable and filterable.

### Core relationship vocabulary

- `contains`: organizational containment.
- `implements`: component implements workflow/ability.
- `uses`: workflow consumes a component, ability, resource or management boundary.
- `depends_on`: prerequisite or dependency.
- `exposes`: workflow exposed by a UI page/route.
- `calls`: workflow invokes an API entrypoint.
- `triggers`: a source event/condition starts a target flow; only add with source evidence.
- `hands_off_to`: ownership or processing moves through a defined contract; show sender, receiver and payload.
- `reads_from` / `writes_to`: data contract direction; only when proven by source.
- `assigned_to`: resource assigned to task/workflow; distinguish static policy from persisted assignment.
- `evaluates`: quality/evaluation relationship.
- `produces` / `consumes`: output/input contract relationship.
- `connects_to`: general connection only where more precise relationship is unavailable and evidence supports it.

Do not add a relationship just to make the graph look connected. Every edge detail must show source, target, direction, reason, owner, contract/data crossing, evidence and status.

### Relationship detail view

Selecting an edge opens:
- source and destination nodes;
- relationship type and direction;
- purpose / why this link exists;
- sender responsibility and receiver responsibility;
- inputs/payload or dependency;
- trigger/condition;
- success and failure return paths;
- source evidence or proposed status;
- connected downstream impacts.

## 12. Workflow micro-flow design

Every workflow should be decomposed into small steps that are understandable without reading code.

Each step node includes:
- step number and short action title;
- actor: Admin / Developer / Aether / System / External provider;
- action and purpose;
- input and output;
- decision condition;
- next step(s);
- dependencies;
- screen/API/component link when known;
- status/evidence tag;
- recovery route.

Provide two linked modes:
- **Simple Flow:** human-readable sequence with decisions and outcomes.
- **Technical Flow:** same sequence with route/component/API/service/data trace.

Do not create a different flow with a different meaning in the technical view. It is the same workflow at a different detail level.

## 13. Developer implementation map

The Developer perspective should use a consistent vertical trace:

User/Admin screen → frontend route → page/component → API client → backend router → middleware/auth → controller → application service → domain policy → repository/model → external adapter/provider → result/state → audit/logging → tests.

Not every workflow uses every layer. Mark absent layers as not applicable, not missing implementation.

For each technical item record:
- exact repository path;
- route/API method and path if verified;
- responsible workflow ID;
- input/output contract;
- authorization boundary;
- persistence or transient state;
- test evidence;
- implementation status and last source inspection note.

A router mount is not a verified list of all nested endpoints. A registry component label is not proof that a file exists. Keep these distinctions visible.

## 14. Master Admin project-data map

Admin's data responsibilities must be visible as a first-class part of the project, not reduced to system settings.

### Four parent classification domains

1. Human Identity: Profession, Role, Designation, Skill, Expertise.
2. Work Context: Category, Responsibility, Department, Business, Industry.
3. Purpose & Requirement: Requirement, Goal, Objective, Project, Client.
4. Execution Context: Process, Workflow, Location, Resource, Tool.

The page must show the relationship between:
- parent classification type;
- management definition;
- classification value/record;
- record-to-record relationships;
- optional task-to-classification links;
- workflows consuming the bounded context.

The page must distinguish a record's existence from activation/visibility, ownership, task linkage and AI eligibility.

### Other Admin project responsibilities

- provider/model setup, lifecycle and adapter capability;
- task resource catalogue and assignment/sharing;
- AI profile/configuration;
- execution prompts and governance;
- approval and audit;
- identity/access/security;
- storage, database and platform operations;
- knowledge and evaluation governance;
- notifications, diagnostics and monitoring.

Each Admin item links to its actual route/page where source-verified. Do not invent routes for planned areas.

## 15. Status and evidence vocabulary

Use distinct labels:

- **Source verified** — traced to current source code/configuration.
- **Registry mapped** — exists in static architecture registry only.
- **Design proposed** — intended flow or relationship not yet proven in source.
- **Partially verified** — some layers traced; remaining layers listed.
- **Planned** — explicitly planned in source/design, not operationally available.
- **Unmapped** — known project area lacks a place in the map.
- **Needs inspection** — insufficient source evidence.

Never use one generic "Implemented" badge to imply frontend, backend, database, integration and end-to-end runtime are all verified.

## 16. Interaction and navigation rules

- Selecting a workflow highlights its full upstream/downstream path.
- Selecting a micro-step highlights predecessor, successor and dependency nodes.
- Selecting a perspective changes the details shown, not the underlying workflow identity or graph relationships.
- Selecting a shared contract reveals both sender and receiver journeys in their own perspective sections.
- Switching to technical mode preserves the same selected workflow/step.
- Search results navigate to the exact node and reveal its parent flow.
- Filters combine predictably: owner, domain, status/evidence, node type and relationship type.
- Provide clear "show full flow", "focus selected", "reset view" and "back to parent" actions.
- Keep the selected node visible after filter changes when possible; otherwise explain why it disappeared.
- Do not auto-expand every workflow at once.
- Change proposals are copy/review artifacts only and never mutate the registry or runtime.

## 17. Visual and motion direction

- Modern, futuristic, professional architecture workspace.
- Use restrained forest-green/teal for Master Admin ownership, blue for Developer technical work, violet for Aether AI reasoning/execution, and neutral treatment for shared contracts.
- Preserve accessible contrast in light and dark themes.
- Use consistent node shapes: project/domain/workflow/step/decision/contract/technical component.
- Use directional connectors with readable relationship labels; avoid excessive crossing and decorative lines.
- Reveal deeper detail progressively: project → domain → workflow → micro-step → technical trace.
- Motion should communicate focus and direction: subtle path tracing, node focus, panel transitions and branch expansion.
- No constant pulsing, distracting animation or motion that obscures labels.
- Respect reduced-motion preferences.
- Maintain compact typography, clear hierarchy, readable spacing and responsive layout.

## 18. Audit and completeness criteria

The page design is not complete until all checks below can be answered.

### Inventory coverage
- Every current workflow ID appears exactly once in the canonical catalogue.
- Every workflow has a named owner.
- Every workflow has Admin, Developer and Aether descriptions (including explicit no-direct-action where applicable).
- Every workflow has micro-steps or a documented reason why step detail is pending.
- Every workflow has entry, outcome, inputs, outputs, dependencies and recovery paths.

### Relationship coverage
- Every edge has valid source and target IDs.
- Every cross-perspective edge names both owners and the handoff contract.
- Every dependency has a direction and reason.
- Every proposed edge is visibly distinguished from source-verified edges.
- No circular or contradictory sequence is introduced without an explicit loop/return meaning.

### Technical coverage
- Every verified page/API/component/service reference points to a real source path.
- Every route is labeled as actual route, router mount, proposed route or unknown.
- Every persistence claim is tied to existing model/repository evidence.
- Every security boundary and authorization rule is identified where relevant.
- Tests and unverified technical gaps are visible.

### User comprehension
- A new reader can understand Aether's overall purpose from the overview.
- A reader can follow one workflow from entry to completion and recovery.
- A reader can understand what Master Admin does, what Developer builds and what Aether does without mixing ownership.
- A reader can follow a handoff from Aether to Admin and back.
- A reader can identify which parts are real source-backed capabilities versus design proposals.

## 19. Design sequence

Complete this page design in the following order:

1. Establish project overview and major connected domains.
2. Place all 53 workflows into the correct domain and owner.
3. Decompose every workflow into readable micro-flows.
4. Complete all three perspectives for every workflow.
5. Map all cross-workflow relationships and shared handoffs.
6. Map Admin data domains and the Aether context consumption boundaries.
7. Map Developer source traces and evidence states.
8. Add decision branches, blocked states and recovery paths.
9. Define the unified page navigation, canvas and inspector.
10. Define responsive, accessibility, visual and motion details.
11. Run the coverage audit and resolve unmapped areas before implementation planning.

## 20. Non-goals and safety boundaries

- No runtime implementation in this design phase.
- No new API, database table, migration or background worker is mandated by this document.
- No assumption that all static registry workflows are live or complete.
- No merge of Aether AI and Master Admin UI/ownership.
- No automatic classification-to-task linking.
- No requirement that classification management activation block task generation.
- No silent substitution for unavailable user-selected provider/model.
- No resource verification lifecycle beyond the requested Done/Cancel request actions.
- No automatic production deployment or self-deployment by Aether.
- No destructive database, migration, reset or backup operations.

## 21. Source references

- `frontend/src/features/admin-shell/pages/WorkflowManagementPage.jsx`
- `frontend/src/features/admin-shell/components/WorkflowPerspectiveWorkspace.jsx`
- `frontend/src/config/aetherProjectMap.js`
- `frontend/src/config/aetherWorkflowRegistry.js`
- `frontend/src/config/aetherWorkflowMicroFlows.js`
- `frontend/src/config/aetherExperienceOwnership.js`
- `docs/AETHER_CENTRAL_WORKFLOW_MANAGEMENT.md`
- `docs/AETHER_END_TO_END_FLOW_DESIGN_MAP.md`
- `docs/AETHER_CROSS_WORKFLOW_HANDOFF_DESIGN.md`
- `docs/AETHER_WORKFLOW_SCREEN_JOURNEY_DESIGN.md`
- `docs/AETHER_WORKFLOW_COMPONENT_SCREEN_MAPPING_DESIGN.md`
- `docs/AETHER_ROUTE_SCREEN_RECONCILIATION.md`
- `docs/AETHER_ADMIN_CLASSIFICATION_DOMAIN_SCREEN_MAPPING.md`
- `docs/AETHER_RESOURCE_PROVIDER_SCREEN_MAPPING_DESIGN.md`
