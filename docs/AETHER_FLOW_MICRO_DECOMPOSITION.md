# Aether Flow Micro-Decomposition

## Purpose and rules

This document separates every registered workflow into small, independently understandable design units. It is the next level below `AETHER_END_TO_END_FLOW_DESIGN_MAP.md`.

- Inventory source: `frontend/src/config/aetherWorkflowRegistry.js`.
- Ownership source: `frontend/src/config/aetherExperienceOwnership.js`.
- Inventory size at this design pass: 53 workflows (27 Aether AI, 17 Master Admin, 9 Shared).
- These are proposed logical sub-flows, not claims that every step already exists in runtime code.
- Existing workflow IDs and ownership are preserved.
- Aether AI and Master Admin keep separate navigation, screens, design systems and operational journeys.
- Shared means a contract/handoff only. Each experience owns its own side of the interaction.
- Backend/API/database is required only for persistence, authorization, shared state, server-side work, secure storage, integrations or audit. UI-only guidance, animation, local previews and transient state remain frontend.
- Missing required resources create/reuse a Resource Collection Request for Admin. Do not silently substitute a user-selected unavailable provider/model.
- Aether can propose improvements; deployment authority remains manual.

## Decomposition notation

Each workflow is split into:
1. **Entry** — what starts it.
2. **Understand / validate** — interpret intent and check required input or permission.
3. **Prepare / decide** — resolve context, options, dependencies or readiness.
4. **Perform** — carry out the actual work.
5. **Check / record** — verify outcome and persist only what must be durable.
6. **Exit / recovery** — success, waiting, blocked, failure, retry, edit or cancel as relevant.

Not every flow needs six separate screens. These are logical steps; several may be presented together when that makes the journey clearer.

---

# A. Aether AI — 27 workflows

## A1. Conversation & user entry

### 1. Core AI Assistant / Chat — `chat-assistant`
Owner: AETHER_AI
- A1.1 Open chat and resolve the current user/session context.
- A1.2 Accept message, attachments and any explicit output/provider constraints.
- A1.3 Validate input and resolve conversation context.
- A1.4 Route the request to the assistant runtime and receive the response.
- A1.5 Render response, supporting content and available message actions.
- A1.6 Recover from validation/provider/network errors with retry or edit; preserve message state correctly.

## A2. Task lifecycle

### 2. Task Intake & Understanding — `task-intake`
Owner: AETHER_AI
- A2.1 Receive a task request from Chat or an approved task entry point.
- A2.2 Identify the user's desired outcome, scope and constraints.
- A2.3 Resolve relevant conversation, management and attachment context.
- A2.4 Detect missing or conflicting information.
- A2.5 Create a normalized task-intent/context package.
- A2.6 Continue to decomposition, or retain a clear blocked/needs-input state where essential information is absent.

### 3. AI Task Generation — `task-generation`
Owner: AETHER_AI
- A3.1 Select the task-generation entry point and relevant management context.
- A3.2 Collect the user's instruction and generation constraints.
- A3.3 Build a generation request using the permitted AI generation path.
- A3.4 Generate candidate task structure and descriptions.
- A3.5 Validate generated fields, hierarchy and relationships.
- A3.6 Preview and save the accepted task structure; show validation errors without silently saving invalid data.

### 4. Task Result Delivery — `result-delivery`
Owner: AETHER_AI
- A4.1 Receive the execution result and its completion/partial/failure state.
- A4.2 Assemble deliverables, evidence and relevant task metadata.
- A4.3 Check that the result matches the requested delivery format.
- A4.4 Present the result with a clear status and next action.
- A4.5 Support available copy, preview, download, share or follow-up actions.
- A4.6 If delivery is incomplete, explain what is missing and offer a valid recovery path.

### 5. Task Dependencies & Execution Queue — `task-dependencies-queue`
Owner: AETHER_AI
- A5.1 Read task hierarchy and declared dependencies.
- A5.2 Validate dependency references and detect invalid/circular relationships.
- A5.3 Determine which tasks are ready, waiting or blocked.
- A5.4 Order eligible work according to dependency and priority rules.
- A5.5 Enqueue or release eligible work through the actual execution mechanism.
- A5.6 Re-evaluate queue state when dependencies complete, fail, change or are cancelled.

## A3. Task execution

### 6. Task Analysis & Decomposition — `task-analysis-decomposition`
Owner: AETHER_AI
- A6.1 Receive normalized task intent and context.
- A6.2 Identify the expected deliverable and acceptance conditions.
- A6.3 Break the work into bounded, actionable steps.
- A6.4 Identify dependencies, risks, required inputs and resource types.
- A6.5 Validate that the plan is sufficiently complete and coherent.
- A6.6 Return the decomposition or mark unresolved blockers explicitly.

### 7. Execution Planning — `execution-planning`
Owner: AETHER_AI
- A7.1 Receive validated task steps.
- A7.2 Resolve execution constraints, priority and permitted resource policy.
- A7.3 Map steps to abilities and execution methods.
- A7.4 Establish step order, dependencies and checkpoints.
- A7.5 Produce an execution plan with expected outputs and verification criteria.
- A7.6 Send the plan to readiness/resource resolution; revise if a dependency cannot be satisfied.

### 8. Task Execution — `task-execution`
Owner: AETHER_AI
- A8.1 Accept an approved/eligible execution plan.
- A8.2 Confirm current readiness and authorization for the selected execution path.
- A8.3 Initialize the execution context and required inputs.
- A8.4 Execute one step at a time using the resolved resource/ability.
- A8.5 Capture actual output, status, errors and evidence per step.
- A8.6 Continue, pause, retry, stop or report partial completion based on real execution outcomes.

### 9. Output Quality Gate — `output-quality`
Owner: AETHER_AI
- A9.1 Receive the produced output and acceptance criteria.
- A9.2 Check completeness against the requested deliverable.
- A9.3 Check correctness, consistency, readability and required formatting.
- A9.4 Check safety, policy and task-specific constraints.
- A9.5 Return pass, pass-with-limitations or fail with actionable findings.
- A9.6 Route failed output for correction/re-execution; never label unchecked output as verified.

### 10. Execution Evidence & Verification — `execution-verification`
Owner: AETHER_AI
- A10.1 Identify which claims or steps require evidence.
- A10.2 Collect outputs, logs, references or tool results actually produced.
- A10.3 Match evidence to the relevant execution step and acceptance condition.
- A10.4 Verify evidence validity and flag missing or contradictory evidence.
- A10.5 Record verification result and provenance where durable history is required.
- A10.6 Return verified, partially verified or unverified status to result delivery.

## A4. Resource readiness & Admin handoff

### 11. Resource Discovery — `resource-discovery`
Owner: AETHER_AI
- A11.1 Read the task plan's required resource types and capabilities.
- A11.2 Search resources assigned to the task first.
- A11.3 Check eligible configured defaults/core utilities according to the Hybrid Policy.
- A11.4 Compare resource capability, availability and constraints with the task requirement.
- A11.5 Produce a resource-readiness report per required resource.
- A11.6 Hand missing or unavailable requirements to resource resolution; do not invent availability.

### 12. Resource Resolution & Readiness — `resource-resolution`
Owner: AETHER_AI
- A12.1 Receive the discovery report and task resource policy.
- A12.2 Resolve explicit user-selected provider/model constraints first.
- A12.3 Resolve task-assigned resources and permitted default resources.
- A12.4 Detect missing provider, model, utility, functionality, tool or setup requirements.
- A12.5 Create/reuse the Shared Resource Collection Request when Admin provisioning is needed.
- A12.6 Hold execution in a visible waiting/blocked state until the required resource becomes available or the request is cancelled; never silently substitute an unavailable user-selected resource.

## A5. Ability orchestration

### 13. Aether Ability Routing — `ability-routing`
Owner: AETHER_AI
- A13.1 Receive task intent and decomposition.
- A13.2 Identify the capability types required for each step.
- A13.3 Match steps to available Aether abilities.
- A13.4 Check ability prerequisites and resource dependencies.
- A13.5 Produce a routing decision and ordered ability invocation plan.
- A13.6 Route unsupported or unavailable capability requirements to an explicit limitation/resource path.

### 14. Optional AI Abilities — `optional-abilities`
Owner: AETHER_AI
- A14.1 Determine whether an optional ability materially helps the task.
- A14.2 Select only relevant abilities (research, reasoning, planning, communication, tool use, etc.).
- A14.3 Prepare the minimum required input/context for each ability.
- A14.4 Invoke the ability and capture its output.
- A14.5 Combine and reconcile outputs with the main task context.
- A14.6 Skip optional abilities when unnecessary; handle ability failure without falsely failing unrelated work.

## A6. Knowledge, learning & evolution

### 15. Execution Learning — `execution-learning`
Owner: AETHER_AI
- A15.1 Receive completed/partial execution records and feedback.
- A15.2 Separate observed facts, user feedback and AI-generated assumptions.
- A15.3 Extract reusable learning signals and failure patterns.
- A15.4 Check privacy, relevance and duplication before retention.
- A15.5 Store eligible learning through the approved knowledge/learning contract.
- A15.6 Make learning available for future evaluation without automatically changing production behavior.

### 16. Knowledge Acquisition & Drafting — `knowledge-acquisition`
Owner: AETHER_AI
- A16.1 Receive a knowledge question or acquisition goal.
- A16.2 Define the scope, source types and expected knowledge output.
- A16.3 Discover and collect permitted source material.
- A16.4 Extract facts, concepts and source provenance.
- A16.5 Create a structured knowledge draft and identify uncertainty.
- A16.6 Submit for review/retention through the knowledge contract; do not present an unreviewed draft as established knowledge.

## A7. Ability catalogue

### 17. Idea Generation Ability — `idea-generation`
Owner: AETHER_AI
- A17.1 Identify the problem, goal or creative prompt.
- A17.2 Resolve constraints and intended audience/context.
- A17.3 Generate diverse candidate ideas.
- A17.4 Group, clarify and compare candidates.
- A17.5 Return selected ideas with rationale and next actions.
- A17.6 Allow refinement or regeneration from user feedback.

### 18. Problem Solving Ability — `problem-solving`
Owner: AETHER_AI
- A18.1 Define the problem and desired state.
- A18.2 Gather known facts, constraints and evidence.
- A18.3 Identify root causes and assumptions.
- A18.4 Generate and compare possible solutions.
- A18.5 Recommend an actionable approach with risks and trade-offs.
- A18.6 Track unresolved unknowns and revise when new evidence arrives.

### 19. Research Ability — `research`
Owner: AETHER_AI
- A19.1 Clarify the research question and scope.
- A19.2 Define source requirements and freshness needs.
- A19.3 Discover and collect relevant sources.
- A19.4 Extract and cross-check findings.
- A19.5 Synthesize findings with citations/provenance and uncertainty.
- A19.6 Deliver the research result and identify gaps requiring more research.

### 20. Critical Thinking Ability — `critical-thinking`
Owner: AETHER_AI
- A20.1 Identify the claim, decision or argument to evaluate.
- A20.2 Separate facts, assumptions, interpretations and unknowns.
- A20.3 Test logical consistency and evidence quality.
- A20.4 Consider counterexamples and alternative explanations.
- A20.5 Produce a balanced assessment with confidence limits.
- A20.6 Re-evaluate when new evidence or changed assumptions appear.

### 21. Goal Planning Ability — `goal-planning`
Owner: AETHER_AI
- A21.1 Capture the goal and intended outcome.
- A21.2 Check scope, timeframe and constraints.
- A21.3 Break the goal into milestones and tasks.
- A21.4 Identify dependencies, resources and measurable indicators.
- A21.5 Present the plan for user acceptance or revision.
- A21.6 Track accepted milestones through the progress workflow.

### 22. Progress Tracking Ability — `progress-tracking`
Owner: AETHER_AI
- A22.1 Resolve the goal/task and its baseline plan.
- A22.2 Read actual task and milestone states.
- A22.3 Compare actual progress with expected progress.
- A22.4 Identify delays, blockers and changed dependencies.
- A22.5 Present progress and recommended next actions.
- A22.6 Refresh tracking when real task state changes; do not fabricate progress.

### 23. Communication Ability — `communication`
Owner: AETHER_AI
- A23.1 Identify communication purpose, recipient context and channel.
- A23.2 Resolve tone, language and required content constraints.
- A23.3 Draft the communication.
- A23.4 Check clarity, completeness and appropriateness.
- A23.5 Present the draft for review or use the explicitly authorized send path.
- A23.6 Support revision and preserve the distinction between draft and sent message.

### 24. Tool Usage Ability — `tool-usage`
Owner: AETHER_AI
- A24.1 Identify the task operation that requires a tool.
- A24.2 Find a configured, permitted tool that supports the operation.
- A24.3 Check permissions, inputs and resource readiness.
- A24.4 Invoke the tool through its approved adapter.
- A24.5 Capture tool output, errors and provenance.
- A24.6 Validate the result before using it in the task; handle unavailable tools through resource resolution.

## A8. Capability expansion

### 25. Content Creation Capability Area — `content-creation`
Owner: AETHER_AI
- A25.1 Identify content type, audience, purpose and delivery format.
- A25.2 Gather brief, references, constraints and source material.
- A25.3 Plan content structure and production steps.
- A25.4 Create the content using relevant abilities and file capabilities.
- A25.5 Review accuracy, originality, quality and format requirements.
- A25.6 Deliver editable output and support revision/export; unsupported formats remain explicit.

### 26. Professional Capabilities — `professional-capabilities`
Owner: AETHER_AI
- A26.1 Identify profession/domain and requested professional outcome.
- A26.2 Resolve applicable standards, role expectations and skill context.
- A26.3 Map work to reusable professional tasks and required knowledge.
- A26.4 Execute the relevant domain workflow and produce deliverables.
- A26.5 Evaluate against domain-specific quality criteria.
- A26.6 Record reusable templates/learning only through approved knowledge governance; this capability remains planned until verified.

### 27. Universal File Processing — `file-processing`
Owner: AETHER_AI
- A27.1 Identify file type, size, source and requested operation.
- A27.2 Validate file safety, access and configured processing limits.
- A27.3 Select the format adapter and operation (read, extract, create, edit, convert, validate or preview).
- A27.4 Process the file and capture structured output/artifacts.
- A27.5 Validate output integrity and provide preview where supported.
- A27.6 Return the artifact or a clear unsupported/failed/limit-exceeded state; complete formats one by one rather than claiming universal support prematurely.

---

# B. Master Admin — 17 workflows

## B1. AI resource administration

### 28. AI Provider & Model Lifecycle — `provider-model-lifecycle`
Owner: MASTER_ADMIN
- B28.1 Open provider/model administration and load authorized registry data.
- B28.2 Add or select a provider and configure its supported connection details.
- B28.3 Discover or enter supported models and their capabilities.
- B28.4 Validate credentials/configuration and test provider/model health.
- B28.5 Activate, deactivate or update routing with required authorization and audit.
- B28.6 Monitor usage/health and recover from failed or expired configurations.

### 29. Provider Setup & Integration — `provider-setup`
Owner: MASTER_ADMIN
- B29.1 Select the provider integration to configure.
- B29.2 Collect required setup fields and credentials securely.
- B29.3 Validate required fields and credential handling.
- B29.4 Establish/test the provider connection.
- B29.5 Save the verified setup through the existing secure backend path.
- B29.6 Show ready, invalid, disconnected or permission-denied state and provide safe reconfiguration.

## B2. Management & classification

### 30. Human Activity & Classification Management — `classification-management`
Owner: MASTER_ADMIN
- B30.1 Select the classification domain/type.
- B30.2 Browse/search existing records and aliases.
- B30.3 Create or edit eligible classification values with validation.
- B30.4 Resolve relationships and duplicate/conflict cases.
- B30.5 Save through the classification API and preserve protected linked-record rules.
- B30.6 Show impact/usage and prevent destructive changes when relationships prohibit them.

## B3. AI configuration and operations

### 31. AI Profiles & Assistant Configuration — `ai-profile-configuration`
Owner: MASTER_ADMIN
- B31.1 Select the assistant/profile configuration scope.
- B31.2 Load current settings and provider/model capabilities.
- B31.3 Edit allowed behavior, defaults and constraints.
- B31.4 Validate compatibility and required fields.
- B31.5 Save and activate according to authorization policy.
- B31.6 Show effective configuration and recover from invalid or failed updates.

### 32. AI Operations & Usage Monitoring — `ai-operations-monitoring`
Owner: MASTER_ADMIN
- B32.1 Select monitoring scope and time range.
- B32.2 Load actual provider, model, execution and activity telemetry.
- B32.3 Filter and inspect usage, latency, errors and cost indicators where available.
- B32.4 Drill into a specific execution/activity record.
- B32.5 Identify anomalies and link to the relevant operational workflow.
- B32.6 Display unavailable telemetry honestly; monitoring views must not synthesize fake metrics.

## B4. Governance

### 33. Approvals & Protected Change Governance — `approval-governance`
Owner: MASTER_ADMIN
- B33.1 Receive an approval-required request/change.
- B33.2 Verify requester, scope, permissions and supporting context.
- B33.3 Review impact, risk and evidence.
- B33.4 Approve, reject or request revision according to policy.
- B33.5 Persist the decision and audit record.
- B33.6 Notify the owning workflow and expose its next state; never imply approval before persistence succeeds.

### 34. Audit & Activity Recording — `audit-activity`
Owner: MASTER_ADMIN
- B34.1 Receive an auditable system or administrative event.
- B34.2 Resolve actor, action, target and timestamp.
- B34.3 Record the event through the approved audit/activity mechanism.
- B34.4 Apply access controls to audit search and detail views.
- B34.5 Search/filter and inspect event history.
- B34.6 Preserve audit integrity and show unavailable/retention-limited records accurately.

## B5. Platform operations

### 35. Admin Notifications — `notifications`
Owner: MASTER_ADMIN
- B35.1 Receive a notification event from an authorized workflow.
- B35.2 Resolve recipient and delivery preferences.
- B35.3 Create/persist the notification when required.
- B35.4 Present unread/read state in the Admin workspace.
- B35.5 Open the related request or operational context.
- B35.6 Handle delivery failure, duplicate events and empty notification states.

### 36. Database Connectivity & Operations — `database-operations`
Owner: MASTER_ADMIN
- B36.1 Open database operations and load configured connection health.
- B36.2 Identify the active primary database and connection status.
- B36.3 Inspect permitted health/schema/operation information.
- B36.4 Preview risky operations and their scope before any execution.
- B36.5 Require explicit authorization/approval for protected operations.
- B36.6 Record outcomes and errors; never trigger migration, reset or destructive actions implicitly.

### 37. Application Diagnostics — `diagnostics`
Owner: MASTER_ADMIN
- B37.1 Select diagnostic scope or reported issue.
- B37.2 Collect available application/runtime diagnostic signals.
- B37.3 Correlate errors with relevant modules and time range.
- B37.4 Present evidence and likely affected workflows.
- B37.5 Provide safe troubleshooting actions or escalation path.
- B37.6 Distinguish confirmed facts from hypotheses; do not claim a fix without verification.

### 38. System Monitoring & Recovery — `system-monitoring`
Owner: MASTER_ADMIN
- B38.1 Load actual infrastructure/service health.
- B38.2 Identify degraded, unavailable or recovering components.
- B38.3 Inspect dependent services and affected workflows.
- B38.4 Select an authorized recovery procedure.
- B38.5 Execute only approved operational actions and capture outcomes.
- B38.6 Re-check health and show recovered, degraded or unresolved state.

## B6. Security & configuration

### 39. Security & Encryption Management — `security-management`
Owner: MASTER_ADMIN
- B39.1 Open security settings with required Admin authorization.
- B39.2 Load current security/encryption configuration without exposing secrets.
- B39.3 Review the target control and its dependencies/impact.
- B39.4 Validate proposed configuration and prerequisites.
- B39.5 Apply protected changes through secure backend services with audit.
- B39.6 Verify effective state and provide recovery guidance without leaking credentials.

### 40. Admin System Configuration — `admin-settings`
Owner: MASTER_ADMIN
- B40.1 Select the settings category.
- B40.2 Load current authorized configuration.
- B40.3 Edit supported settings and explain their scope.
- B40.4 Validate values and dependencies.
- B40.5 Save through the existing settings persistence path.
- B40.6 Show saved/effective state or a recoverable validation/save error.

### 41. Feature & Capability Management — `feature-management`
Owner: MASTER_ADMIN
- B41.1 Browse the registered feature/capability catalogue.
- B41.2 Inspect ownership, dependencies and current availability.
- B41.3 Select a feature and review impact before changing it.
- B41.4 Validate configuration and permission constraints.
- B41.5 Apply supported availability/configuration changes.
- B41.6 Show the effective feature state and affected experience areas.

## B7. Experience and integration governance

### 42. Admin Page & Navigation Management — `page-navigation-management`
Owner: MASTER_ADMIN
- B42.1 Load the authoritative route/page catalogue.
- B42.2 Inspect page ownership, access rules and navigation grouping.
- B42.3 Propose page visibility/order/group changes.
- B42.4 Validate route existence, role permissions and navigation consistency.
- B42.5 Save only capabilities supported by the current navigation configuration backend.
- B42.6 Clearly mark unsupported dynamic navigation controls as unavailable/planned, not as working toggles.

### 43. Plugins & External Integrations — `plugin-integration`
Owner: MASTER_ADMIN
- B43.1 Discover available integration/plugin definitions.
- B43.2 Inspect provider, requested scopes and required permissions.
- B43.3 Request user/Admin authorization and establish the connection.
- B43.4 Verify connection and available actions.
- B43.5 Assign permitted integration capabilities to relevant workflows.
- B43.6 Revoke, disconnect or recover failed integrations; this workflow remains planned until runtime support is verified.

### 44. Workflow Automation & Scheduled Operations — `workflow-automation`
Owner: MASTER_ADMIN
- B44.1 Define the automation goal and trigger type.
- B44.2 Select eligible workflow steps and permitted actions.
- B44.3 Configure schedule/event conditions and input mapping.
- B44.4 Validate dependencies, permissions, duplicate execution and recovery policy.
- B44.5 Enable the automation only after explicit authorization.
- B44.6 Monitor runs, pause/disable, retry or recover; this workflow remains planned until the scheduler/runtime is verified.

---

# C. Shared contracts — 9 workflows

Shared workflows do not create a shared Aether/Admin screen. The sub-flows below identify the contract lifecycle; each experience separately designs its own user interface.

## C1. Resource request boundary

### 45. Resource Collection Requests — `resource-collection`
Owner: SHARED
- C45.1 Aether detects a required resource that cannot be resolved.
- C45.2 Aether creates/reuses a request containing resource type, need, task reference and context.
- C45.3 Contract exposes the request to Master Admin.
- C45.4 Master Admin reviews and provisions/configures the resource using its own Admin screens.
- C45.5 Admin marks the request Done or Cancel; keep lifecycle intentionally simple.
- C45.6 Aether receives/reads the resulting request state and re-checks readiness before resuming; no invented verification workflow.

## C2. Evaluation & controlled evolution

### 46. Aether Self-improvement & Evolution — `self-improvement`
Owner: SHARED
- C46.1 Collect improvement signals from execution, feedback and evaluation.
- C46.2 Identify a candidate improvement and its evidence.
- C46.3 Define scope, expected benefit and possible impact.
- C46.4 Prepare a proposal/patch for review.
- C46.5 Route required governance/review to the appropriate Admin boundary.
- C46.6 Keep deployment manual; record accepted, rejected, revised or deferred outcome.

### 47. AI Evaluation & Performance Review — `ai-evaluation`
Owner: SHARED
- C47.1 Select the output, execution or ability to evaluate.
- C47.2 Load applicable criteria and evidence.
- C47.3 Evaluate accuracy, intent match, completeness, quality and presentation as applicable.
- C47.4 Record findings, confidence and limitations.
- C47.5 Provide actionable feedback to Aether learning and Admin monitoring contexts through their own views.
- C47.6 Track evaluation status without treating a score as proof when evidence is absent.

### 48. Advanced Aether Evolution — `advanced-aether`
Owner: SHARED
- C48.1 Receive an approved improvement candidate.
- C48.2 Map affected workflows, abilities, contracts and dependencies.
- C48.3 Prepare a versioned change scope and implementation plan.
- C48.4 Review patch, tests and impact evidence.
- C48.5 Obtain required manual authorization before release/deployment.
- C48.6 Track rollout and rollback evidence; coordinated versioning/rollout remains partial until verified.

## C3. Execution records and prompt contract

### 49. Execution Prompts & History — `execution-prompts-history`
Owner: SHARED
- C49.1 Resolve the execution type and prompt context.
- C49.2 Select or prepare an eligible prompt version.
- C49.3 Apply prompt variables and validate required inputs.
- C49.4 Execute through the owning workflow and capture the prompt/version reference.
- C49.5 Persist/search execution history under the correct access rules.
- C49.6 Inspect prior runs and reuse/edit prompts without overwriting immutable execution evidence.

## C4. Identity and access contract

### 50. Identity, Roles & Workspace Access — `identity-access`
Owner: SHARED
- C50.1 Receive sign-in/session request.
- C50.2 Authenticate identity using the configured auth mechanism.
- C50.3 Resolve role, permissions and workspace access.
- C50.4 Authorize the requested route/action at the appropriate boundary.
- C50.5 Maintain/refresh/revoke session state as supported.
- C50.6 Show access denied, expired session or recovery path without exposing protected data.

## C5. Storage and file contract

### 51. Storage & Chat File Attachments — `storage-file-attachments`
Owner: SHARED
- C51.1 Receive a file from an authorized Chat/task entry point.
- C51.2 Validate file type, size, count and security constraints.
- C51.3 Store through the configured storage provider and obtain a durable reference.
- C51.4 Expose authorized metadata/reference to the owning workflow.
- C51.5 Retrieve, preview, download or delete according to permissions and supported capabilities.
- C51.6 Handle upload, storage, retrieval and preview failures with clear recovery; do not expose filesystem secrets.

## C6. Knowledge store contract

### 52. Knowledge Store & Retrieval — `knowledge-store`
Owner: SHARED
- C52.1 Receive an eligible knowledge draft/source from Aether.
- C52.2 Validate source provenance, ownership and retention eligibility.
- C52.3 Normalize and store approved knowledge records.
- C52.4 Index records for supported retrieval.
- C52.5 Retrieve relevant records with provenance and access filtering.
- C52.6 Return evidence-backed results or an explicit no-result/unsupported state; full indexed retrieval remains partial until verified.

## C7. Software and development contract

### 53. Software & Development Capability Area — `software-development`
Owner: SHARED
- C53.1 Receive a software task and resolve repository/scope constraints.
- C53.2 Inspect relevant source and map affected files/dependencies.
- C53.3 Prepare a bounded change plan and risk assessment.
- C53.4 Implement changes in the authorized branch/workspace.
- C53.5 Run relevant checks and review the resulting diff/evidence.
- C53.6 Present the patch for human review; merge/deployment remain separately authorized and manual.

---

# D. Cross-flow handoff rules

1. **Aether → Shared resource request → Master Admin:** Aether owns the blocked task and its waiting state; Admin owns the provisioning/request-management interface. The request record is the contract between them.
2. **Master Admin → configured provider/model → Aether:** Admin owns credentials, setup, activation and governance. Aether consumes only the configured capability exposed by the runtime.
3. **Aether → shared storage contract:** Aether owns the task/chat interaction; storage owns secure persistence and retrieval mechanics.
4. **Aether → knowledge contract:** Aether owns acquisition and use; the shared store owns approved persistence/index/retrieval contracts.
5. **Aether → evaluation/evolution boundary → Admin governance:** Aether owns improvement ideas and proposals; protected review/deployment decisions remain manually governed.
6. **Identity/access applies across both experiences:** authorization is a shared platform contract, but Aether and Admin still have separate experience shells.
7. **Software development:** Aether owns the user task journey; shared development integrations expose repository/patch contracts; human review and deployment authorization remain explicit.

# E. Required states for every applicable sub-flow

- Initial / empty: explain what this step does and the next action.
- Loading: show only real in-flight work; no fake progress.
- Ready: required inputs and dependencies are satisfied.
- Waiting: waiting for an external result or Admin resource action.
- Blocked: identify the exact missing prerequisite and the owner who can resolve it.
- Validation error: point to the field/condition that needs correction.
- Failed: show the actual failure and a safe retry path.
- Partial: show completed and incomplete parts separately.
- Cancelled: preserve accurate state and explain what was cancelled.
- Success: show the actual outcome and next available action.

# F. Next design pass

1. Reconcile each sub-flow with real frontend routes/components and backend routes/services.
2. Mark every sub-step as existing, partial, missing, or not applicable using source evidence.
3. Identify the exact screen sequence separately for Aether AI and Master Admin.
4. Validate every shared handoff contract and both experience-specific sides.
5. Resolve duplicate/overlapping screens and missing transitions.
6. Only after the full flow map is coherent, proceed to component-level design, responsive layout, motion and micro-interactions.
