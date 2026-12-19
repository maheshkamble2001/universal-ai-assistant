# Aether Workflow-to-Screen Journey Design

## Purpose and scope

This design maps all 53 registered workflows (27 Aether AI, 17 Master Admin and 9 Shared) to understandable screen journeys. It is a design artifact for Workflow Management only. It does not implement pages, APIs, database changes, automation or unrelated product features.

Aether AI, Master Admin and Developer remain separate perspectives. Shared workflows define contracts between experiences, not merged screens. Screen names below are proposed design concepts, not claims that those screens or actions already exist.

## 1. Screen design principles

1. One screen may contain several logical micro-steps. Do not create a separate page for every micro-step.
2. Keep the user's primary goal visible with one obvious next action.
3. Separate overview, work surface and detail. Prefer contextual drawers when they avoid unnecessary navigation.
4. Keep Aether AI and Master Admin navigation, identity, permissions and interaction models separate.
5. Show shared handoffs as clear request/response states in each owning experience.
6. Data-backed states must come from verified sources. If unavailable, show Unknown, Not connected or Not supported.
7. Define empty, loading, ready, waiting, blocked, validation error, failed, partial, cancelled and success states where applicable.
8. Use progressive disclosure for advanced details, provenance, dependencies and diagnostics.
9. Preserve source workflow, perspective and filters when navigating to a connected workflow.
10. Motion must explain state change or direction, not decorate every element. Respect reduced-motion preferences.
11. Desktop may use graph plus detail panel; narrow screens should use a single-column journey and clear back path.
12. These screen proposals remain design-level until reconciled with actual routes, components, APIs and permissions.

## 2. Reusable screen patterns

| ID | Screen / panel | Purpose |
|---|---|---|
| S01 | Workflow Overview | Goal, owner, entry point, inputs, outputs and related flows |
| S02 | Intake / Context | Request, attachments, domain, constraints and provenance |
| S03 | Configure / Prepare | Options, dependencies, resource readiness and validation |
| S04 | Workbench | Main work, steps, activity and actual progress |
| S05 | Review / Decision | Preview, evidence, quality findings and decision |
| S06 | History / Detail | Durable records, actor, version and references |
| S07 | Blocked / Recovery | Exact blocker, responsible owner, retry, cancel or escalation |
| S08 | Admin Catalogue | Search, filters, records, aliases and relationships |
| S09 | Admin Request Queue | Requests, origin, capability and Done / Cancel |
| S10 | Admin Configuration | Effective settings, validation and audit |
| S11 | Developer Flow Inspector | Routes, components, services, contracts, data and tests |
| S12 | Shared Handoff Detail | Source, target, payload, authority, state and outcome |
| S13 | Architecture Graph | Perspective, area, workflows, connections and pipeline |
| S14 | Evidence / Diagnostics | Logs, test results, provenance, health and errors |

## 3. Aether AI screen journeys — 27 workflows

The following are proposed screen sequences, not promises of existing routes.

| # | Workflow | Proposed screen journey |
|---:|---|---|
| 1 | Core AI Assistant / Chat (chat-assistant) | Chat Workspace → Message / Attachment Composer → Response & Artifact View → Message Actions / Retry → Conversation History |
| 2 | Task Intake & Understanding (task-intake) | Task Request Preview → Intent & Constraints Review → Context / Attachment Review → Missing Information or Ready State → Continue to Analysis |
| 3 | AI Task Generation (task-generation) | Generation Workspace → Context & Instructions → Generation Options → Candidate Task Tree Preview → Validate / Edit → Save Confirmation |
| 4 | Task Result Delivery (result-delivery) | Result Overview → Deliverable Preview → Evidence & Limitations → Copy / Export / Follow-up → Delivery History |
| 5 | Task Dependencies & Execution Queue (task-dependencies-queue) | Task Tree → Dependency Map → Readiness & Blockers → Queue Order Review → Queue Activity / Recovery |
| 6 | Task Analysis & Decomposition (task-analysis-decomposition) | Analysis Overview → Goal & Acceptance Criteria → Proposed Steps → Dependency / Risk Review → Decomposition Result |
| 7 | Execution Planning (execution-planning) | Plan Overview → Step & Ability Mapping → Resource / Constraint Review → Order Review → Plan Confirmation |
| 8 | Task Execution (task-execution) | Execution Overview → Live Step Workbench → Step Detail / Output → Pause / Retry / Stop Controls → Execution Summary |
| 9 | Output Quality Gate (output-quality) | Quality Review Overview → Requirement Checklist → Findings & Corrections → Pass / Limited / Fail Decision → Rework Handoff |
| 10 | Execution Evidence & Verification (execution-verification) | Verification Overview → Evidence Collection → Claim-to-Evidence Map → Verification Findings → Verified / Partial / Unverified Result |
| 11 | Resource Discovery (resource-discovery) | Required Capabilities → Resource Catalogue Search → Candidate Capability Detail → Compatibility Comparison → Discovery Summary |
| 12 | Resource Resolution & Readiness (resource-resolution) | Readiness Overview → Assigned / Default Resource Review → Constraint Conflict Detail → Ready or Blocked Decision → Resource Request Handoff |
| 13 | Aether Ability Routing (ability-routing) | Ability Routing Overview → Task Step Capability Map → Eligible Ability Comparison → Dependency Check → Routing Plan |
| 14 | Optional AI Abilities (optional-abilities) | Ability Suggestions → Ability Detail / Relevance → Input Context Preview → Run / Skip Decision → Ability Output Review |
| 15 | Execution Learning (execution-learning) | Learning Inbox → Signal / Feedback Detail → Fact vs Assumption Review → Retention Eligibility → Learning Record / Deferred State |
| 16 | Knowledge Acquisition & Drafting (knowledge-acquisition) | Knowledge Goal → Source Scope → Research / Extraction Workbench → Draft & Provenance Review → Submit / Revise |
| 17 | Idea Generation Ability (idea-generation) | Idea Brief → Constraint & Audience Context → Idea Board → Compare / Group → Selected Ideas & Next Steps |
| 18 | Problem Solving Ability (problem-solving) | Problem Brief → Facts & Unknowns → Root-Cause Map → Solution Comparison → Recommendation & Risks |
| 19 | Research Ability (research) | Research Brief → Source Strategy → Research Workbench → Findings & Citation Review → Research Report / Gaps |
| 20 | Critical Thinking Ability (critical-thinking) | Claim / Decision Brief → Fact & Assumption Split → Evidence / Logic Review → Counterargument Panel → Balanced Assessment |
| 21 | Goal Planning Ability (goal-planning) | Goal Brief → Scope & Timeframe → Milestone Builder → Dependency / Resource Review → Plan Acceptance |
| 22 | Progress Tracking Ability (progress-tracking) | Goal / Task Overview → Actual Progress Timeline → Planned vs Actual Comparison → Blocker Detail → Next Actions |
| 23 | Communication Ability (communication) | Communication Brief → Recipient / Tone / Channel → Draft Editor → Clarity & Safety Review → Draft / Authorized Send Outcome |
| 24 | Tool Usage Ability (tool-usage) | Tool Requirement → Eligible Tool Catalogue → Permission / Input Review → Tool Run Workbench → Output & Provenance Review |
| 25 | Content Creation Capability (content-creation) | Creative Brief → References & Constraints → Content Structure → Creation Workbench → Quality / Format Review → Editable Deliverable |
| 26 | Professional Capabilities (professional-capabilities) | Profession & Outcome Brief → Standards / Skills Context → Professional Workflow Plan → Deliverable Workbench → Domain Quality Review |
| 27 | Universal File Processing (file-processing) | File Intake → Type / Safety / Limit Review → Operation Selection → Processing Workbench → Preview / Integrity Check → Artifact or Unsupported Result |

### Aether journey navigation model

- Primary navigation may group Chat, Tasks, Abilities, Knowledge and History only where those areas exist.
- A task journey keeps a persistent task identity/context header.
- Task stages use a horizontal stepper on wide screens and a compact vertical timeline on narrow screens.
- A blocked stage opens a focused blocker panel with its responsible workflow and handoff; it does not silently jump into Admin navigation.
- The user sees an understandable task status. Admin-only request processing remains in the separate Master Admin experience.
- Result delivery distinguishes output, evidence, limitations and follow-up actions.

## 4. Master Admin screen journeys — 17 workflows

| # | Workflow | Proposed screen journey |
|---:|---|---|
| 28 | AI Provider & Model Lifecycle (provider-model-lifecycle) | Provider / Model Overview → Provider Detail → Model Catalogue → Capability & Health Review → Activate / Deactivate Confirmation → Usage / Health Detail |
| 29 | Provider Setup & Integration (provider-setup) | Setup Catalogue → Provider Setup Form → Secure Credential Entry → Connection Test → Save / Activation Review → Setup Health Detail |
| 30 | Human Activity & Classification Management (classification-management) | Classification Workspace → Domain / Type Selector → Records Catalogue → Record Editor → Alias & Relationship Manager → Usage / Impact Detail |
| 31 | AI Profiles & Assistant Configuration (ai-profile-configuration) | Profile Overview → Profile Detail → Behavior / Defaults Editor → Provider Compatibility Review → Save / Activation Confirmation → Effective Configuration |
| 32 | AI Operations & Usage Monitoring (ai-operations-monitoring) | Operations Overview → Time / Scope Filters → Usage & Health Dashboard → Execution / Activity Drill-down → Anomaly Detail → Related Workflow |
| 33 | Approvals & Protected Change Governance (approval-governance) | Approval Inbox → Request Detail → Scope / Risk / Evidence Review → Approve / Reject / Revise Decision → Decision History |
| 34 | Audit & Activity Recording (audit-activity) | Audit Overview → Search / Filter → Event Detail → Actor / Target / Correlation Trace → Export / Retention Information |
| 35 | Admin Notifications (notifications) | Notification Centre → Notification Detail → Related Request / Workflow → Read / Unread State → Delivery / Empty / Error State |
| 36 | Database Connectivity & Operations (database-operations) | Database Health Overview → Connection Detail → Permitted Schema / Operation Inspection → Risk Preview → Authorization Gate → Operation Outcome / Audit |
| 37 | Application Diagnostics (diagnostics) | Diagnostics Overview → Scope / Time Selection → Diagnostic Signals → Error / Dependency Correlation → Troubleshooting Detail → Verification Outcome |
| 38 | System Monitoring & Recovery (system-monitoring) | System Health Overview → Service Detail → Dependency Impact Map → Recovery Procedure Review → Authorized Action → Health Re-check |
| 39 | Security & Encryption Management (security-management) | Security Overview → Control Detail → Impact / Prerequisite Review → Protected Configuration Editor → Authorization / Audit → Effective State |
| 40 | Admin System Configuration (admin-settings) | Settings Categories → Setting Detail → Configuration Editor → Validation / Dependency Review → Save Confirmation → Effective State |
| 41 | Feature & Capability Management (feature-management) | Capability Catalogue → Capability Detail → Dependency / Impact View → Supported Configuration → Change Confirmation → Effective Availability |
| 42 | Admin Page & Navigation Management (page-navigation-management) | Page Catalogue → Page Detail → Ownership / Permission Review → Navigation Proposal → Route / Access Validation → Supported Save or Planned-State Explanation |
| 43 | Plugins & External Integrations (plugin-integration) | Integration Catalogue → Integration Detail / Scopes → Authorization → Connection Test → Capability Assignment → Disconnect / Recovery |
| 44 | Workflow Automation & Scheduled Operations (workflow-automation) | Automation Overview → Trigger & Goal Builder → Workflow Step Selector → Conditions / Permissions Review → Enable Confirmation → Run History / Pause / Recovery |

### Master Admin journey navigation model

- Master Admin has its own shell, navigation, identity and permission-aware workspace.
- Project knowledge/catalogue management is a first-class Admin area, not hidden under generic system settings.
- Admin landing page prioritizes actionable queues: resource requests, approvals, operational alerts and data-quality work.
- Catalogue pages use consistent list/detail/edit patterns, with relationship and impact context available without losing the current record.
- Protected actions require deliberate review/confirmation and show the real persisted outcome.
- Resource request processing uses the deliberately simple Done / Cancel action model. Do not add a separate verification workflow; Aether re-evaluates readiness against the actual resource catalogue.

## 5. Shared contract journeys — 9 workflows

Shared means the underlying contract, not a combined experience. Each side has a separate screen path.

| # | Workflow | Aether AI side | Master Admin side | Developer inspection |
|---:|---|---|---|---|
| 45 | Resource Collection Requests (resource-collection) | Blocked Task → Request Summary → Waiting State → Resource Readiness Re-check | Resource Request Queue → Request Detail → Provision via relevant Admin workflow → Done / Cancel → Request History | Handoff Inspector: origin, request payload, owner, status, idempotency and return outcome |
| 46 | Aether Self-improvement & Evolution (self-improvement) | Learning Signals → Improvement Candidate → Benefit / Risk Proposal → Proposal Status | Review Queue → Proposal Detail → Approve / Reject / Revise → Manual Deployment Governance | Change Inspector: evidence, scope, version, affected workflows and review contract |
| 47 | AI Evaluation & Performance Review (ai-evaluation) | Evaluation Result / Feedback → Learning Signal Summary | Evaluation Dashboard → Evaluation Detail → Trend / Operational Context | Evaluation Inspector: criteria, evidence, score provenance and status transitions |
| 48 | Advanced Aether Evolution (advanced-aether) | Approved Change Status → User-facing capability impact where relevant | Protected Change Review → Manual Release Authorization → Rollout / Rollback Review | Evolution Inspector: patch version, tests, dependency map, approval and release evidence |
| 49 | Execution Prompts & History (execution-prompts-history) | Task Execution Prompt Context → Run Detail / Result History | Prompt Governance / Shared History views only where authorized | Prompt & History Inspector: prompt version, variables, execution record and access policy |
| 50 | Identity, Roles & Workspace Access (identity-access) | Sign-in / Session → Aether Workspace Access → Access Denied / Expired Recovery | Admin Sign-in / Session → Admin Workspace Authorization → Role / Permission Detail | Identity Inspector: actor, session, role, permission decision and protected resource |
| 51 | Storage & Chat File Attachments (storage-file-attachments) | Attachment Composer → Upload / Validation State → File Preview / Reference → Use in Task | Storage Configuration / Operational Detail only where authorized | Storage Inspector: file reference, owner, provider, limits, lifecycle and access boundary |
| 52 | Knowledge Store & Retrieval (knowledge-store) | Knowledge Search / Context Preview → Source Detail / Provenance → Use in Task | Knowledge Governance / Catalogue Review where supported | Knowledge Inspector: source, approval, index state, retrieval and permission filter |
| 53 | Software & Development Capability Area (software-development) | Software Task Brief → Scope / Repository Constraints → Change Plan → Patch Review Result | Approval / Governance view only when a protected action requires Admin authority | Developer Workbench: repository, branch, files, dependencies, diff, checks and review status |

## 6. Developer perspective: implementation journey for every workflow

The Developer perspective is a separate architecture/engineering workspace, not an Admin or Aether user screen. Every workflow should be inspectable through the same sequence:

1. **Workflow Brief:** purpose, owner, scope, triggers, outcomes and current evidence.
2. **UI / Route Map:** entry points, screens, navigation transitions and permission gates.
3. **Frontend Map:** pages, components, state ownership, loading/empty/error states and interactions.
4. **Backend Map:** routes, controllers, application services, repositories and external adapters, only where source evidence exists.
5. **Data Map:** existing records/tables, relationships, ownership, persistence and lifecycle. Do not propose a new table merely to make the diagram look complete.
6. **Integration Map:** inbound/outbound contracts, provider/tool connections, events and dependent workflows.
7. **Validation Map:** unit/integration/UI checks, acceptance criteria and evidence.
8. **Gap & Risk Review:** existing, partial, missing, unverified, not applicable; dependencies and safe next design action.

Proposed development tasks remain explicitly proposed until verified against source code; do not silently represent them as existing work items.

## 7. Screen transition and interaction specification

Every transition declares:
- Trigger: user action, system event or receiving handoff.
- From / To: stable screen IDs and workflow IDs.
- Preconditions: required input, permission and dependency readiness.
- Data carried: minimum required context and record references.
- State change: what changes and where it is persisted.
- Failure path: validation, permission, timeout, unavailable dependency or conflict.
- Return path: how the user returns to the source workflow without losing context.

Common interactions:
- Selecting a graph node opens its workflow detail.
- Selecting a pipeline stage opens its screen journey and micro-flow details.
- Selecting a cross-workflow edge opens the handoff detail, showing source, receiver and contract.
- Selecting a dependency opens its owning workflow while preserving the current graph filter and a back link.
- Editing a design node changes only the design artifact unless a real authorized implementation action is explicitly invoked.
- Reserve confirmation dialogs for consequential actions.
- Inline validation explains how to correct the issue.
- Long-running operations show real status updates; never fabricate percentages or activity feeds.

## 8. Architecture Graph screen layout

### Desktop
- **Top bar:** Workflow Management title, project scope, search and saved view/filter controls.
- **Left rail:** Perspective selector (Whole Architecture / Aether AI / Master Admin / Developer / Shared Contracts) and functional-area navigation.
- **Main canvas:** Interactive architecture/pipeline graph with grouped workflow nodes and cross-workflow edges.
- **Right detail panel:** Selected workflow, owner, purpose, stages, screens, dependencies, handoffs, inputs/outputs and design gaps.
- **Secondary drawer:** Developer mapping, validation evidence and unresolved design questions.

### Mobile / narrow layout
- Replace simultaneous graph and side panel with a single-column flow.
- Perspective and area filters become compact accessible selectors.
- Selecting a node opens a full-screen detail route with persistent back action.
- Pipeline stages become a vertical timeline.
- Handoff details use a focused page/drawer; avoid tiny labels and horizontal overflow.

## 9. Motion and visual behavior

- Graph entry: short fade/position transition, no long intro animation.
- Workflow expansion: connected nodes reveal in sequence with reduced-motion fallback.
- Handoff: subtle directional path from source to receiver with owner-boundary labels.
- Waiting: calm state indicator; never simulate progress.
- Success/failure: concise state transition and text explanation; color is never the only signal.
- Panel open/close: consistent motion and focus management.
- Filters update the graph without losing selected workflow context when still in scope.
- Respect reduced motion, keyboard navigation, visible focus and screen-reader labels.

## 10. Screen state and accessibility checklist

- [ ] Loading, empty, ready, waiting, blocked, validation error, failed, partial, cancelled and success states are defined where applicable.
- [ ] Every screen has a clear title, purpose and primary next action.
- [ ] No critical state is conveyed by color alone.
- [ ] Keyboard users can traverse filters, graph nodes, panels and actions.
- [ ] Focus is managed when opening/closing drawers and detail views.
- [ ] Graph information has an accessible list/tree alternative.
- [ ] Mobile layouts avoid horizontal overflow and preserve a clear back path.
- [ ] Reduced-motion preference is respected.
- [ ] User-facing and Admin-only data/actions remain separated.
- [ ] Unverified backend functionality is labelled as a design gap, not a working control.

## 11. Validation status and next design layer

This document maps proposed screen journeys to all 53 registered workflow IDs. It does not prove that the current product has these screens, routes, APIs or permissions.

Next design-only pass:
1. Build a route-to-screen reconciliation matrix from the actual frontend route registry.
2. For each workflow, mark every proposed screen as existing, partial, missing, not applicable or unverified.
3. Map each screen to real components and backend contracts only where source evidence exists.
4. Add screen-level input/output schemas and decision/exception branches.
5. Validate that every handoff has matching source-side and receiver-side journeys.
6. Review the complete architecture for duplicates, orphan screens, missing entry/exit paths and ownership conflicts.
7. Only after these design layers are coherent, complete the visual component system and detailed animation specifications.

No implementation work is authorized by this document.
