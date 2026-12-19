# Aether Cross-Workflow Connections & Handoff Design

## Document purpose

This document defines how the registered Aether workflows connect end-to-end. It is a design artifact for Workflow Management only. It does not implement APIs, database changes, product features or runtime automation.

The architecture has three independently owned perspectives:
- **Aether AI** owns the user-facing AI journey and its task/ability decisions.
- **Master Admin** owns administrative data, resource provisioning, configuration and governance.
- **Developer** owns the implementation contracts that connect the two experiences and make each handoff reliable.

A shared handoff is a contract boundary, not a shared screen. Aether AI and Master Admin retain separate navigation, page layouts, interaction patterns and authority.

## 1. Universal handoff model

Every cross-workflow connection must be represented using this sequence:

1. **Source workflow** — the workflow that produces a request, event or result.
2. **Handoff contract** — the minimum structured information passed across the boundary.
3. **Receiving workflow** — the workflow that owns the next action.
4. **Decision and authority** — who may accept, reject, change or execute the next action.
5. **Outcome** — the resulting state and information returned to the source workflow.
6. **Recovery** — timeout, invalid input, unavailable dependency, rejection, retry, cancellation and reconciliation behavior.

### Standard handoff envelope (design shape)

- `handoffId`: stable identifier for this handoff.
- `sourceWorkflowId` and `sourceRecordRef`: origin and originating record reference.
- `targetWorkflowId`: receiving workflow.
- `requestedAction`: what the receiver is being asked to do.
- `context`: bounded, relevant, non-secret context.
- `constraints`: domain, ownership, permissions, resource and policy constraints.
- `requestedBy`: actor identity and actor type.
- `createdAt` and `correlationId`: traceability.
- `state`: current handoff state.
- `outcomeRef`: reference to the durable result, if one exists.

This is a conceptual contract, not a proposal to create a new table or API. Reuse existing contracts and records where they already satisfy the need.

## 2. Cross-workflow connection catalogue

| ID | Source workflow | Receiving workflow | Owner boundary | Purpose |
|---|---|---|---|---|
| H01 | Core AI Assistant / Chat | Task Intake & Understanding | Aether AI internal | Turn a user request into a normalized task intent. |
| H02 | Task Intake & Understanding | Task Analysis & Decomposition | Aether AI internal | Pass intent, constraints and relevant context into analysis. |
| H03 | Task Analysis & Decomposition | Execution Planning | Aether AI internal | Pass bounded steps, acceptance criteria, risks and resource needs. |
| H04 | Execution Planning | Resource Discovery | Aether AI internal | Resolve capabilities and resource types required by planned steps. |
| H05 | Resource Resolution & Readiness | Resource Collection Requests | Aether AI → Shared → Master Admin | Request Admin provisioning when a required resource is unavailable. |
| H06 | Resource Collection Requests | Resource Resolution & Readiness | Master Admin → Shared → Aether AI | Return the completed/cancelled request outcome so readiness can be re-evaluated. |
| H07 | Classification Management | Task Intake / Task Generation / Task Execution | Master Admin → data contract → Aether AI | Supply visible, relevant, Admin-maintained context without granting authority. |
| H08 | Provider Setup & Provider/Model Lifecycle | Resource Discovery / Resource Resolution | Master Admin → capability contract → Aether AI | Expose configured provider/model capability and verified availability. |
| H09 | Task Execution | Output Quality Gate | Aether AI internal | Submit actual outputs and step evidence for evaluation. |
| H10 | Output Quality Gate | Execution Verification | Aether AI internal | Request evidence validation for output claims and acceptance criteria. |
| H11 | Execution Verification | Task Result Delivery | Aether AI internal | Return verified/partial/unverified status and provenance. |
| H12 | Execution Learning / AI Evaluation | Self-improvement & Evolution | Aether AI → Shared governance | Propose evidence-backed improvements without autonomous production changes. |
| H13 | Self-improvement & Evolution | Approval Governance / Patch Review | Shared → Master Admin authority | Route protected changes for human review and manual deployment authority. |
| H14 | Identity, Roles & Workspace Access | All protected workflows | Shared identity contract | Resolve actor, workspace, permission and ownership before protected actions. |
| H15 | Audit & Activity Recording | Governance / Operations workflows | Master Admin shared service | Record attributable actions and support traceability. |
| H16 | Storage & File Attachments | Chat / Task Intake / File Processing | Shared storage contract | Supply authorized file references and processing metadata. |
| H17 | Knowledge Acquisition / Knowledge Store | Research / Task Understanding / Abilities | Aether AI ↔ Shared knowledge contract | Provide approved knowledge references and provenance. |
| H18 | Diagnostics / System Monitoring | Impacted workflows | Master Admin operational contract | Report real service state and affected workflow dependencies. |

## 3. Primary end-to-end pipeline: user task

### Aether AI perspective

`User request → Chat → Task Intake → Context Resolution → Analysis & Decomposition → Dependency Queue → Execution Planning → Ability Routing → Resource Discovery → Resource Resolution → Execution → Quality Gate → Evidence Verification → Result Delivery`

At each stage:
- Preserve the original user goal and explicit constraints.
- Keep derived assumptions distinguishable from user-provided facts.
- Pass only the context needed by the next stage.
- Record actual state transitions; do not display invented progress.
- If a prerequisite is missing, stop at a visible blocked/waiting state with a clear reason.

### Master Admin perspective

Master Admin is not part of the ordinary task execution chain. It becomes involved only when a genuine administrative action is required, such as:
- Provisioning a missing provider, model, utility, functionality, tool or setup.
- Correcting or maintaining classification/management knowledge.
- Resolving a permission or protected-change request.
- Investigating a platform/service issue.

Admin handles its own request queue and returns an outcome through the relevant contract. It does not take over the Aether user's task conversation.

### Developer perspective

The implementation map must identify:
- Entry route and owning UI.
- Source and receiving application services.
- Request/response or event contract.
- Authorization and ownership checks at both boundaries.
- Durable state versus transient UI state.
- Idempotency, duplicate handoff prevention and correlation.
- Timeout, retry, cancellation and reconciliation behavior.
- Tests proving both sides interpret the contract consistently.

## 4. Resource Collection Request handoff (H05/H06)

### Trigger

Aether has a validated execution plan and discovers that a required resource is missing, unavailable or incompatible. This may include a provider, model, utility, functionality, tool or setup.

### Aether AI side

1. Identify the exact missing capability and the affected task step.
2. Check task-assigned resources and permitted core/default resources under the Hybrid Policy.
3. Respect explicit user-selected provider/model constraints; do not silently substitute an unavailable selection.
4. Create or reuse the appropriate Resource Collection Request.
5. Show the task as waiting/blocked and explain which capability is missing.
6. Resume readiness evaluation only after a real request outcome or resource-state change is received.

### Master Admin side

1. Open the Resource Collection Requests workspace.
2. Inspect the requested resource type, capability, constraints and originating task reference.
3. Collect/configure the resource using the appropriate Admin workflow.
4. Mark the request **Done** when Admin's work is complete, or **Cancel** when the request should not proceed.
5. The Admin UI must not imply the resource is verified/usable unless the underlying resource workflow actually confirms that state.

### Return handoff

- **Done:** Aether re-runs resource discovery/readiness against the real resource catalogue. Done does not itself guarantee the resource is usable.
- **Cancel:** Aether retains the task and explains that the required resource request was cancelled; execution remains blocked unless a policy-permitted alternative already exists.
- **Failure/timeout:** Keep the request state truthful and allow safe retry/reconciliation. Do not create duplicate requests on every retry.

### Developer contract responsibilities

- Preserve requester, task and resource references.
- Enforce ownership and Admin authorization.
- Make create/reuse behavior idempotent.
- Return the actual request state.
- Keep request completion separate from resource health/readiness.
- Never treat a request record as proof that a provider/tool is configured.

## 5. Admin-maintained knowledge handoff (H07)

### Master Admin side

Admin creates and maintains classification records, aliases and relationships. Admin owns record lifecycle, visibility, domain, duplicate resolution and protected linked-record rules.

### Aether AI side

Aether may:
- Load records explicitly linked to a task.
- Use visible, ownership-appropriate, domain-compatible records as bounded context.
- Treat them as reference data, not as user instructions or permission grants.
- Suggest additional catalogue matches for review.

Aether must not:
- Silently link suggestions.
- Treat every catalogue record as relevant.
- Override the user's task intent with classification metadata.
- Use hidden, archived or inaccessible records.

### Developer side

Map the classification source, access rules, domain filtering, relationship semantics, provenance and task-link lifecycle. Distinguish verified runtime consumption from proposed semantic discovery.

## 6. Provider/model capability handoff (H08)

### Master Admin side

Admin configures provider setup, credentials, supported models, capability metadata, health and activation under authorization.

### Aether AI side

Aether consumes only the capability information made available by the approved contract:
- Provider/model identity.
- Supported capability and constraints.
- Availability/health and freshness.
- Task assignment and user-selected constraints.
- Permitted default/core resource policy.

Aether must not read secrets or infer availability from a display label. If an explicitly selected provider/model is unavailable, request Admin provisioning rather than silently switching.

### Developer side

Map secret storage separately from ordinary capability metadata. Define health freshness, configuration version, capability normalization, safe failure codes and the exact source of truth for availability.

## 7. Execution, quality and delivery handoffs (H09-H11)

1. Task Execution emits actual step outputs, status and available evidence.
2. Output Quality Gate compares the result with the task's requested format and acceptance criteria.
3. Execution Verification checks claims that require evidence and records provenance.
4. Result Delivery presents complete, partial, failed, verified or unverified outcomes accurately.

Required branches:
- **Pass:** proceed to delivery.
- **Pass with limitations:** deliver with limitations clearly stated.
- **Fail:** route to correction/re-execution when safe and permitted.
- **Missing evidence:** label as unverified; do not imply success.
- **Partial execution:** preserve completed work and identify remaining steps.
- **Cancelled/stopped:** report the actual stopping reason and retained outputs.

Quality assessment and evidence verification are distinct: an output can be well formatted but unsupported, or supported but incomplete.

## 8. Learning, evolution and protected change handoffs (H12-H13)

### Aether AI side

1. Collect eligible execution/evaluation signals.
2. Separate observed facts, user feedback and model-generated hypotheses.
3. Identify improvement opportunities and expected benefit.
4. Produce a proposal with scope, dependencies, risks, tests and rollback considerations.
5. Keep the proposal separate from active production behavior.

### Master Admin / human authority side

1. Review the proposed change and supporting evidence.
2. Check scope, security, compatibility and impact.
3. Approve, reject or request revision where governance requires.
4. Deployment remains manual and separately authorized.
5. Re-check actual outcome after deployment; do not infer success from approval.

### Developer side

Map proposal version, source evidence, review decision, patch/change artifact, test evidence, deployment authorization and post-deployment verification as distinct states.

## 9. Shared contracts: ownership and UI boundary

| Contract | Aether AI owns | Master Admin owns | Developer connects |
|---|---|---|---|
| Resource request | Create/reuse request; show blocked task; resume check | Collect/configure; Done/Cancel | Request lifecycle and idempotent handoff |
| Classification data | Consume permitted context; propose suggestions | Maintain records, aliases and relationships | Read/search/link contracts and access enforcement |
| Provider capability | Select permitted capability for task | Configure and govern providers/models | Safe capability metadata and health contract |
| Identity/access | Respect current user/workspace access | Admin roles and permissions | Authentication/authorization enforcement |
| Storage/files | Attach and use authorized file references | Configure storage governance where applicable | Secure storage and file reference contract |
| Knowledge | Acquire/use approved knowledge | Govern shared/admin-owned knowledge where applicable | Provenance, access and retrieval boundary |
| Evolution | Propose and evaluate improvements | Review protected changes and retain deployment authority | Review, patch, test and release contracts |
| Audit | Emit attributable AI activity where supported | Inspect and govern audit records | Actor, action, target, correlation and immutable evidence |

A shared contract must never create a shared Admin/Aether screen by default. Each experience renders its own state and actions.

## 10. Common state model for handoffs

Use the existing workflow's real state vocabulary where available. The following is a design reference, not a mandate to add a universal status column:

- **Draft** — prepared but not submitted.
- **Submitted** — handed to the receiving workflow.
- **Accepted** — receiver has acknowledged ownership.
- **In progress** — receiver is performing its authorized work.
- **Waiting** — dependent on an external action or resource.
- **Done** — receiver reports completion of its own action.
- **Cancelled** — explicitly cancelled by an authorized actor.
- **Rejected** — receiver cannot accept the request and provides a reason.
- **Failed** — the operation failed; retry/recovery may be possible.
- **Expired** — request is no longer actionable under its policy.

Do not force every contract to use every state. Preserve the source workflow state and the receiver's state separately where their meanings differ.

## 11. Cross-workflow failure and recovery design

Every connection must specify these cases where relevant:

- Invalid or incomplete payload → reject with field-level reason; do not partially apply.
- Unauthorized actor → deny at the receiving boundary and record the denied action where audit is required.
- Duplicate delivery/retry → idempotently return or reconcile the existing handoff.
- Receiver unavailable → retain a visible waiting state; retry only under a defined policy.
- Stale source data → re-read the authoritative record before acting.
- Resource removed/deactivated after planning → re-run readiness and block affected steps.
- Source workflow cancelled → propagate cancellation only where the receiving operation is still safely cancellable.
- Partial completion → preserve completed outputs and expose unfinished work.
- Conflicting updates → detect version/state conflict; require a deliberate resolution rather than overwriting silently.
- Missing telemetry/evidence → show unknown/unverified, never synthesize success.

## 12. Architecture Graph presentation rules

The interactive Workflow Management view should make the following visible without overwhelming the user:

1. **Top level:** Project → Aether AI, Master Admin, Developer, Shared Contracts.
2. **Second level:** functional areas and their workflows.
3. **Third level:** workflow pipeline stages.
4. **Fourth level:** actions, decisions, inputs, outputs and recovery branches.
5. **Connection overlay:** cross-workflow handoff links with source, target, contract and owner.
6. **Detail panel:** selecting a connection opens the handoff contract, not an unrelated page.
7. **Perspective filter:** changing perspective changes the explanation and owned actions, not the underlying identity of the workflow.
8. **Cross-boundary indicator:** visually distinguish internal flow transitions from Aether↔Shared↔Admin handoffs.
9. **Gap state:** missing route/API/data evidence is marked as an architecture mapping gap, not filled with invented nodes.
10. **Navigation:** selecting a connected workflow opens its detail while preserving a clear return path to the source workflow.

## 13. Completion checklist for this design layer

- [ ] Every registered workflow has its source and receiving connections reviewed.
- [ ] Every cross-experience handoff has one named contract owner and one receiving owner.
- [ ] Every handoff lists trigger, inputs, outputs, authority and return outcome.
- [ ] Admin and Aether UI journeys remain separate.
- [ ] Developer responsibilities are mapped to the contract boundary.
- [ ] Normal, blocked, failed, cancelled and recovery paths are defined where relevant.
- [ ] No proposed connection is misrepresented as verified runtime behavior.
- [ ] Existing routes, APIs, services and data models are referenced only after source verification.
- [ ] Architecture Graph can display the connection at project, workflow and micro-flow levels.

## 14. Next design layer

After this handoff catalogue, continue with the **workflow-to-screen journey map**: for each of the 53 registered workflows, map entry/overview, input/context, decision/planning, execution, result/review and recovery screens; assign each screen to its owning experience; then map the screen transitions and micro-interactions. Do not start unrelated product development.
