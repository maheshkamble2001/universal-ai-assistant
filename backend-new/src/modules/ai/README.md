# AI provider integration and Main AI utilities

Google Gemini is one provider adapter, not the project's only supported provider. Main AI is currently Claude Haiku 5.5 (`claude-haiku-5-5`). The shared provider registry supports Anthropic, Google Gemini, Groq, OpenAI, DeepSeek and NVIDIA NIM. Main AI requests now pass through a provider-neutral orchestrator with `main`, `auto` and `all` modes. Configure provider credentials server-side:

```env
ANTHROPIC_API_KEY=your_anthropic_api_key
GEMINI_API_KEY=your_google_ai_studio_api_key # supporting provider / prompt optimizer
GROQ_API_KEY=your_groq_api_key
OPENAI_API_KEY=your_openai_api_key
DEEPSEEK_API_KEY=your_deepseek_api_key
NVIDIA_API_KEY=your_nvidia_api_key
```

Claude Haiku 5.5 is the pinned Main AI model. Gemini is retained as a supporting provider and as the dedicated prompt optimizer. The prompt optimizer runs before task-provider selection; it never calls Main AI recursively. `main` mode calls Claude only, `auto` mode classifies the task and tries providers in priority order with fallback, and `all` mode runs one eligible chat model per provider in parallel then asks Claude to synthesize the successful responses when Claude is available. `all` mode can incur multiple provider calls and corresponding usage charges.

Database INSERT, UPDATE and DELETE operations must be exposed to Main AI only through authenticated, permission-checked backend tools. The model must never receive database credentials or execute raw SQL directly. Sequelize remains the execution layer; use transactions, input validation, scoped permissions and audit logging for mutations. Large jobs should be delegated to backend workers, not another AI provider.

The key is never returned by status endpoints. Do not put it in frontend environment variables or commit it to source control.

## Authenticated API

The routes are mounted under the backend API prefix:

- `GET /ai/google-models` — list the requested model entries and their setup status
- `GET /ai/google-models/:modelKey/status` — one model's safe configuration status
- `POST /ai/google-models/:modelKey/test` — perform a live provider check for a supported capability
- `POST /ai/google-models/:modelKey/generate` — text/multimodal generation and robotics requests
- `POST /ai/google-models/:modelKey/speech` — text-to-speech requests
- `POST /ai/google-models/:modelKey/embeddings` — embedding requests
- `POST /ai/google-models/:modelKey/live/handshake` — validate and close a Live API session
- `POST /ai/google-models/:modelKey/music/handshake` — validate and close a Lyria Realtime session

All routes require the existing authentication middleware. Request/response transport encryption remains controlled by the existing central encryption configuration.

## Capability boundaries

Generation, robotics, TTS, embeddings and Live sessions use separate SDK surfaces. The Live API route currently exposes a session handshake through the application adapter; a browser/mobile client still needs to stream audio/video frames and handle server messages.

Catalogue states are deliberately distinct:
- `ID_VERIFIED_ENDPOINT_TEST_REQUIRED`: a documented candidate API model ID is present; live account access is not yet confirmed.
- `VERIFY_API_ID`: exact API model ID is not confirmed; calls are blocked.
- `NOT_AVAILABLE_IN_GEMINI_DEVELOPER_API`: the requested product is not currently exposed as this Gemini Developer API capability.

Lyria Realtime has a dedicated music-session adapter (`live.music.connect`) and Gemini Live models use the Live session adapter (`live.connect`). These are session-handshake endpoints only; they do not proxy persistent media streaming. A display entry is not proof of account access, so each provider still needs a real credential-backed test.

## Local tests

```bash
npm run test:main-ai
npm run test:google-ai
```


## Separate AI utility systems

The backend exposes two separately scoped utility systems:

- `/admin/ai-utilities` — Master Admin only. Project analysis, development planning, code review, architecture/security review, provider/model planning, and technical research.
- `/ai/utilities` — authenticated Chat AI utility surface attached to the Main AI API. Intent understanding, task planning, research assistance, answer review, and knowledge assistance.

Both systems share the Main AI task-executor adapter today, but have separate catalogs, prompts, API scopes, and authorization boundaries. The Admin utility requires the Master Admin claim; Chat utilities require a valid authenticated session. Admin execution emits structured operational log events without logging prompts or secrets.

The utility application layer depends on a provider-neutral `taskExecutor.execute(...)` contract. When the dynamic provider/model router is implemented, it can replace the current Main AI adapter without changing either utility catalog or its authorization rules.

## Utility tests

```bash
npm run test:ai-utilities
npm run test:main-ai
```


## Main AI pre-routing Prompt Optimizer

Every production Main AI task passes through the Prompt Optimizer before the task provider/model configuration is resolved. The optimizer first normalizes/compacts the task locally. Tasks shorter than 1,200 characters use the local compaction pass only; longer tasks use a dedicated low-thinking Gemini optimizer executor with a 256-token maximum output budget. This threshold avoids spending an AI call on small prompts where optimization overhead could exceed savings. Configure its model independently with `GEMINI_PROMPT_OPTIMIZER_MODEL` (defaults to `gemini-3.8-flash`). The optimized task is then passed to Main AI's task execution path. The optimizer executor calls the provider adapter directly and never calls Main AI, preventing recursion.

The optimizer's provider usage is returned under `data.promptOptimization.usage` alongside the normal task model usage. If AI optimization fails or cannot shorten the structured prompt, the deterministic local prompt is retained. The task-provider resolver is now the shared multi-provider orchestrator. It selects a provider/model using task category and the registered model catalogue.

## AI-powered Prompt Optimizer

The authenticated Chat AI utility API exposes `POST /ai/utilities/optimize-prompt`. It first compacts and normalizes the supplied task locally (deduplicates repeated constraints, removes blank sections), then asks the shared Main AI task executor to rewrite it as the shortest unambiguous prompt while preserving every requirement. The current Main AI transport uses the configured Gemini model; provider selection remains behind the task-executor boundary so a future model router can replace it without changing this utility.

The optimizer requests a low thinking level and a small provider-side output budget (derived from the compact prompt, capped at 800 tokens). The downstream task's `maxOutputTokens` is also retained in the returned prompt metadata/instructions. If Main AI is unavailable or fails, the service returns the deterministic local compact prompt and records a safe fallback reason. Set `useAI: false` to request local-only optimization.

Request fields: `task` (required), `context`, `constraints` (string array), `acceptanceCriteria` (string array), `outputFormat`, `language`, `maxOutputTokens` (64–4000; downstream response target), and `useAI` (default true). The AI optimization call itself is metered by the configured provider. Returned token counts are provider-reported usage when available; local character/4 estimates are approximate only.


## Multi-provider orchestration

Authenticated Main AI requests are served by `POST /ai/chat`. Optional request field `mode` accepts:
- `main` (default): use the pinned Claude Haiku 5.5 Main AI only.
- `auto`: classify the task (general, coding, reasoning), select one preferred model per provider, and fall back sequentially if a provider fails.
- `all`: call one eligible chat/generation model per registered provider in parallel, retain successful results, and ask Claude to synthesize them when Claude is among the successful providers. If synthesis is unavailable, return a labelled deterministic combination.

The request body accepts `{ "message": "...", "mode": "main|auto|all", "responseLanguage": "auto|en|mr|hi" }`. The response includes safe `routing` metadata: mode, task type, selected provider or providers, fallback/aggregation information and sanitized provider failures. Credentials are resolved only inside provider adapters. Provider status endpoints resolve managed encrypted credential presence without returning credential values.

The orchestrator currently uses a fixed default model per supported provider and a deterministic task classifier. `auto` and `all` modes fail closed unless the provider is enabled, the model is enabled, and its latest connection test passed in the managed Prisma registry. Only the Master Admin can change provider/model activation. The pinned `main` mode remains Claude Haiku 5.5 and does not depend on supporting-provider activation. Cost/latency learning and dynamic model catalogue discovery remain future enhancements.


## Aether task abilities

Aether's task abilities are provider-neutral application capabilities. They use the configured Main AI service as the reasoning engine, but their contracts and outputs are not tied to Claude or to any one provider. Supporting providers remain available through the existing provider registry/orchestrator.

### Ability 01 — Task Understanding

Implementation: `application/createTaskUnderstandingAbility.js`

- Converts a user task into a structured understanding: intent, goal, type, scope, requirements, constraints, known/missing information, assumptions, ambiguities, clarification need, success criteria and risk level.
- Preserves explicit user preferences for output format, provider, model, resources and instructions; it does not invent preferences.
- Asks for clarification only when missing or ambiguous information materially blocks a correct plan.
- Does not execute tasks, call tools, mutate records or authorize actions.
- Integrated before the existing Task Action Planner and Task Execution service. If essential clarification is required, execution is stopped and the question is returned.
- Unit coverage: `tests/unit/modules/ai/application/createTaskUnderstandingAbility.test.js` and `tests/unit/modules/task-collections/application/createTaskUnderstandingExecutionService.test.js`.

### Ability 02 — Task Analysis

Implementation: `application/createTaskAnalysisAbility.js`

- Accepts the structured result from Task Understanding and analyzes complexity, effort, dependencies, required abilities, resource/tool/utility capabilities, risks and mitigations, execution stages, parallelism, success criteria and open questions.
- Uses capability names rather than assuming a particular provider, model, tool or resource exists.
- Can recommend human approval for consequential work, but never grants approval or performs execution.
- Returns a normalized, validated analysis object for a later planning stage.
- This ability is currently a standalone application capability; it is not yet wired into live task execution.

### Ability 03 — Task Decomposition

Implementation: `application/createTaskDecompositionAbility.js`

- Accepts Task Understanding and Task Analysis outputs and converts them into a bounded list of ordered, actionable subtasks.
- Each subtask includes an objective, description, dependencies, priority, required ability/resource/tool/utility capabilities and acceptance criteria.
- Identifies safe parallel groups and review checkpoints; dependency indexes are validated to prevent forward references and cycles.
- Does not execute, schedule or dispatch subtasks, select providers/models, mutate records or grant approvals.
- This ability is standalone and is not wired into live task execution.
- Unit coverage: `tests/unit/modules/ai/application/createTaskDecompositionAbility.test.js`.

### Ability 04 — Execution Planning

Implementation: `application/createExecutionPlanningAbility.js`

- Converts validated Understanding, Analysis and Decomposition outputs into a structured execution plan.
- Defines one plan step per subtask, dependency-aware execution waves, preconditions, resource-resolution needs, verification and safe failure handling.
- Preserves explicit user preferences; admin-configured resources remain the default when the user has not selected resources.
- Marks readiness as READY, BLOCKED or NEEDS_APPROVAL; approval recommendations and high-impact risks cannot be silently treated as authorization.
- Does not execute, schedule, dispatch, call tools, choose providers/models, mutate records or grant approvals.
- This ability is standalone and is not wired into live task execution.
- Unit coverage: `tests/unit/modules/ai/application/createExecutionPlanningAbility.test.js`.

### Ability 05 — Resource & Capability Resolution

Implementation: `application/createResourceCapabilityResolutionAbility.js`

- Resolves Task Analysis capability requirements against an injected resource catalog.
- Admin-configured resources are the default; explicit user resource selections take precedence and are not silently replaced.
- Requires a resource to be assigned to the task and enabled before marking a capability resolved; a separate test flag is not required by the resource-collection policy.
- Checks an explicitly selected provider/model only through an injected availability checker; without one, availability remains UNVERIFIED and the plan is BLOCKED.
- Reports missing capabilities and per-subtask resource matches without invoking resources or exposing credentials.
- Does not execute tasks, call tools/utilities, select replacement providers/models, perform automatic fallback, grant approvals or mutate records.
- Standalone ability; no new database tables or management UI.
- Unit coverage: `tests/unit/modules/ai/application/createResourceCapabilityResolutionAbility.test.js`.

\n\nThe task resource assignment service exposes `listAvailableCapabilities({ ownerUserId, taskId })`. It returns active assignments for the authenticated task owner, enriches catalog-backed assignments with declared capability metadata, and does not expose credentials or invoke adapters.

Admin-owned catalog resources can now be assigned through an injected `resourceSharingPolicy.resolveForTask({ resourceId, resourceType, taskOwnerUserId })` policy. The policy must explicitly return the active resource and `source: "ADMIN"`; otherwise cross-owner assignment is denied. Assignment provenance is stored in the existing `configuration_json` field, callers cannot forge it, and Admin sharing is rechecked when capabilities are listed so revoked sharing is not treated as available. The runtime accepts an optional `resourceSharingPolicy` dependency, but no default Admin-sharing policy is enabled yet. Existing user-owned resources continue to work without this dependency. This adds no database table or schema column.\n\n### Ability 06 — Guarded Task Execution

Implementation: `application/createTaskExecutionAbility.js`

- Executes a previously prepared plan through an injected step executor; it does not discover or invent tools.
- Requires the execution plan and resource resolution to be READY before any executor is called.
- Requires an explicit `EXECUTION_AUTHORIZED` or `EXECUTING` approval state for approval-gated plans.
- Executes dependency waves in order and only runs parallel steps when the plan explicitly marks every step in that wave as PARALLEL.
- Stops later waves after a failure; dependent steps are not executed.
- Supports an injected verification callback and never marks a failed verification as successful.
- Does not select providers, silently fallback, grant approvals, or mutate task records.
- Standalone coordination ability; live wiring to the existing task execution service/resource adapters is a separate integration step.
- Unit coverage: `tests/unit/modules/ai/application/createTaskExecutionAbility.test.js`.

### Ability 07 — Execution Verification & Result Evaluation

Implementation: `application/createExecutionVerificationAbility.js`

- Evaluates execution evidence against task success criteria and execution-plan completion checks.
- Requires an injected criteria evaluator and validates that every criterion is evaluated exactly once.
- Uses PASS, FAIL and UNCERTAIN outcomes; only all-PASS criteria with all execution steps successful can be VERIFIED.
- Execution failures and explicit failed step-verification outcomes prevent successful verification.
- An unavailable evaluator produces NEEDS_REVIEW; it never silently treats output as successful.
- Does not perform task actions, fabricate evidence, mutate task records, or grant approvals.
- Standalone ability; live integration with task execution/history is a separate phase.
- Unit coverage: `tests/unit/modules/ai/application/createExecutionVerificationAbility.test.js`.

### Ability 08 — Result Delivery & Reporting

Implementation: `application/createTaskResultDeliveryAbility.js`

- Prepares a user-facing report from task execution results and verification outcomes.
- Preserves the actual verification state; only VERIFIED can produce COMPLETED_VERIFIED.
- Distinguishes COMPLETED_WITH_FAILURES from COMPLETED_REQUIRES_REVIEW.
- Supports Markdown, plain text and JSON output formats.
- Includes execution and acceptance-criteria summaries, with optional per-step output.
- Redacts secret-like object fields by key before including step output.
- Does not persist reports or send them externally; transport/API integration is a separate phase.
- Unit coverage: `tests/unit/modules/ai/application/createTaskResultDeliveryAbility.test.js`.

### Ability 09 — Execution History & Learning

Implementation: `application/createExecutionLearningAbility.js`

- Analyzes supplied execution outcomes, verification results and delivery status to identify success patterns, failure patterns, blocked conditions and evidence gaps.
- Produces reviewable learning signals and improvement proposals; optional evaluator output is treated as suggestions only.
- A successful execution becomes a candidate reference pattern, not automatic model training.
- Does not persist history, change policies/resources/code, train models, deploy changes or mutate execution records.
- Reuses the existing Task Activity Log / task history infrastructure as the future persistence source; integration is a separate phase and does not require a new table.
- Unit coverage: `tests/unit/modules/ai/application/createExecutionLearningAbility.test.js`.

### Development boundary

Develop abilities individually: define the contract, implement the capability, add unit tests, verify CI, and document the reusable output before integrating the next stage. Keep execution, provider routing, resource resolution, permission checks, approvals and audit history in their existing modules. Do not create a duplicate Management module or a new database table for these abilities during this development phase.


## Aether task execution pipeline coordinator

The task-collections application now includes
`createAetherTaskExecutionPipelineService`, a dependency-injected coordinator
for the pre-execution stages:

1. Task Understanding
2. Task Analysis
3. Task Decomposition
4. Execution Planning
5. Resource & Capability Resolution
6. Delegation to the existing Task Execution Service

The coordinator stops before execution when clarification, a blocked plan,
human approval, or unresolved resources are reported. It adapts the
Task Analysis capability field names to the Resource Resolution contract
(`requiredResources/Tools/Utilities` to
`requiredResource/Tool/UtilityCapabilities`).

This coordinator is independently testable and is not yet wired into the live
task-collections runtime. Task assignment provenance is now recorded in the
existing assignment `configuration_json`, and the runtime accepts an optional
Admin resource-sharing policy. Live coordinator wiring remains held until a
real Admin sharing policy is composed into the application and a deterministic
criteria evaluator is supplied; the existing `task_resources` schema itself
still has no source/visibility field.

The coordinator now supports optional post-execution injection of the persisted
Execution Evidence Adapter, Execution Verification, Result Delivery and
Execution Learning abilities. When all four are supplied, it converts the
persisted task execution record (including actual resource adapter outcomes),
evaluates the analysis success criteria and plan completion checks, prepares a
truthful report, and derives non-persisted learning proposals. A verifier
failure is downgraded to `NEEDS_REVIEW`; it does not rewrite or invalidate the
persisted execution record. Learning proposals are not saved, training is not
automatic, and no task status is changed. These stages remain opt-in until the
coordinator is composed into the live runtime with an explicit criteria
evaluator and the correct resource provenance policy.


### Main AI Core and Missing Resource Collection Requests

The Resource & Capability Resolution ability distinguishes utilities already available inside Main AI from additional task resources:

- Inject Main AI's built-in utility catalogue through `listInternalCapabilities`. A matching built-in utility is resolved as `RESOLVED_INTERNAL` and does not create an external resource request.
- When no explicit user resource selection exists, task-attached resources and the existing admin resource catalogue are checked. An explicit user selection is never silently substituted.
- External resources must be configured, enabled and assigned to the task before they can be used. Resource Collection Request lifecycle is separate: Admin marks each request `PENDING`, `DONE` or `CANCELLED`; `DONE` records collection completion and does not automatically assign a resource to tasks.
- Missing external capabilities produce structured `RESOURCE_COLLECTION` request descriptors. The resolver itself does not persist requests, expose credentials or invoke resources.
- `createResourceCollectionRequestService` converts those descriptors into the existing `ApprovalRequest` / `ApprovalEvent` workflow. It uses `request_type=RESOURCE_COLLECTION`, records only capability metadata (never secrets), and avoids duplicate pending requests for the same task and capability.
- The Aether pipeline accepts an optional `resourceRequestService`. When resource resolution is blocked, it submits missing-resource requests if that service is injected, then stops execution. A request being submitted does not make the resource available; the task remains blocked until Admin has collected/configured the resource and assigned it to the task. Testing is not a prerequisite for marking the collection request DONE.
- This is an application-level integration seam. The current live task-collections runtime has not yet injected the approval-backed request service; runtime composition and the user/admin setup workflow remain a separate integration step.
- No new database table is introduced. Existing approval request/event tables are reused.

Tests: `tests/unit/modules/ai/application/createResourceCapabilityResolutionAbility.test.js`, `tests/unit/modules/task-collections/application/createResourceCollectionRequestService.test.js`, and `tests/unit/modules/task-collections/application/createAetherTaskExecutionPipelineService.test.js`.


### Ability 10 — Global Resource Ecosystem Discovery

Implementation: `application/createResourceDiscoveryAbility.js`

- Discovers reusable resources beyond the immediate requirements of one task.
- Covers AI providers/models, tools/integrations, utilities/functionalities, APIs/services, knowledge/data, storage/databases, automation, communication, development, media, research, security, analytics, human expertise and infrastructure.
- Produces Admin-reviewable `RESOURCE_COLLECTION` proposals with domain, capability, description, use cases, relevance and priority.
- Existing capability inventory is supplied to reduce duplicate proposals.
- Admin remains responsible for reviewing, collecting and configuring each resource. Discovery does not claim availability, expose credentials, auto-assign resources or execute tools.
- The live task-collections runtime now injects the existing Approval Service into the resource request service. Master Admin can trigger global discovery through `POST /api/task-collections/resources/discover`; each proposal is persisted as an existing `ApprovalRequest` and appears in the existing `/api/approvals` inbox.
- The endpoint is Master Admin-only. It does not run automatically on every task, preventing request spam. It records an activity event and deduplicates pending proposals by domain and capability.
- Approval persistence is integrated, but the downstream Admin collection/configuration/publishing workflow and automatic task-resource assignment are not yet implemented. An approved proposal does not mean the resource is installed or available.
- Unit coverage: `tests/unit/modules/ai/application/createResourceDiscoveryAbility.test.js`.

Resource collection is therefore not restricted to resources missing from a particular task. Aether can propose a broad reusable ecosystem for Admin review, while actual task execution still uses only resources that have been configured and assigned to the task. Resource collection completion does not require a separate test or verification step.


### Execution Evidence Adapter — Next Evolution Step

Implementation: `application/createExecutionEvidenceAdapter.js`

- Converts the existing persisted `TaskExecutionHistory` record into the structured `results[]` contract expected by Execution Verification.
- Uses only the persisted execution status and actual `result_text`; it does not infer individual subtask outcomes or invent tool evidence.
- A successful history record without result text is treated as failed evidence rather than a verified success.
- Running or non-terminal records are rejected; only `SUCCEEDED` and `FAILED` records are accepted.
- Actual external resource execution evidence is included from persisted `input_snapshot.resourceExecutionResults`; planned resources without persisted outcomes are never represented as executed.
- This adapter does not itself verify the task, persist new records, mutate task status, or change resource availability. Its resource evidence is bounded and redacts secret-like output keys.

Unit coverage: `tests/unit/modules/ai/application/createExecutionEvidenceAdapter.test.js`.

The adapter is now consumed by the optional post-execution coordinator path. The coordinator still requires all four post-execution dependencies and is not yet composed into the live task-collections runtime.


#### Resource execution evidence extension

The Execution Evidence Adapter now also reads actual `input_snapshot.resourceExecutionResults` persisted by the task resource execution registry.

- Emits one evidence result per persisted resource adapter outcome, alongside the Main AI result.
- Maps `SUCCEEDED`, `FAILED`, `REJECTED`, and `SKIPPED` into verification-compatible states; rejected resources become `BLOCKED`.
- Any non-successful configured resource outcome prevents the aggregate evidence status from being successful.
- Does not infer outcomes from the resource execution plan; a planned/ready resource without an actual persisted adapter result is not reported as executed.
- Redacts secret-like keys from structured resource results and bounds nested output size.
- Resource evidence is limited to the existing persisted adapter result records; no new table or schema migration is introduced.

Tests cover success/failure aggregation, missing resource evidence, rejected/skipped outcomes and secret-key redaction.


### Explicit Task Provider / Model Preferences

Task execution now forwards the normalized user preference object and response
language to the task AI resource resolver. When the user explicitly supplies
both `providerId` and `modelKey`, that pair takes precedence over the task's
default AI model assignment. If the pair is incomplete, unavailable, or its
provider execution fails, execution returns a clear error instead of silently
switching to Main AI or another provider. When no explicit provider/model is
selected, the existing task-assigned model and Main AI default/fallback policy
continues to apply. User instructions and output-format preferences are also
included in the task execution prompt.

This fixes the execution-routing boundary only; it does not yet mean the
Aether multi-ability coordinator is wired into the live runtime. Main AI
continues to power its own planning and verification abilities independently
of task-specific provider/model choices.


### Ability 11 — Knowledge Acquisition & Structuring

Implementation: `application/createKnowledgeAcquisitionAbility.js`

- Converts user-supplied text into a structured knowledge preview: summary, topics, evidence-linked facts, concepts, entities, relationships, action items, open questions and keywords.
- Supports pasted text and extracted source text from existing Chat attachments. PDF, DOCX, TXT, Markdown, LOG, YAML, SQL, LaTeX and HTML/HTM/XHTML extraction is connected where the existing Chat input environment provides a safe text extractor. Unsupported binary formats are not decoded as text.
- Treats source content as untrusted data and instructs Main AI to ignore embedded instructions.
- Requires exact source quotations for extracted facts and other evidence-bearing items. Items whose evidence cannot be found in the supplied source are discarded.
- Enforces bounded source length, response arrays and field lengths; reports uncertainty and limitations instead of adding outside facts.
- Exposes authenticated `POST /api/ai/knowledge/structure` and a Chat UI preview panel.
- Does not persist source content, create Knowledge Base records, index, publish, train models or perform external actions. Saving/review/publishing is a separate future integration with the existing Knowledge governance workflow; no database schema or table is added.
- Unit coverage: `tests/unit/modules/ai/application/createKnowledgeAcquisitionAbility.test.js` and `frontend/src/features/chat/components/knowledgeSourceAdapter.test.js`.
- The Chat Knowledge panel can select extracted attachment text or accept pasted text; source text above 60,000 characters is not submitted. Original attachment payloads are not forwarded by this integration.


### Knowledge Draft Review Integration

- `createKnowledgeDraftService.js` saves an explicitly submitted structured preview as an existing Supabase `ApprovalRequest` with request type `KNOWLEDGE_REVIEW`.
- The request appears in the existing Master Admin Approval Center; approval/rejection remains governed by the existing approval service.
- Only the bounded structured result and source metadata are saved. Original source text, file payloads, credentials and raw attachments are not copied into the approval record.
- User endpoints: `POST /api/ai/knowledge/drafts` and `GET /api/ai/knowledge/drafts`.
- Draft review requests currently use the approval service's maximum 24-hour expiry. An approved review is not a Knowledge Base publish; durable knowledge storage, indexing and a separate publish action remain future work.
- No new database table, schema sync, legacy SQLite access or automatic publish is introduced.
- Unit coverage: `tests/unit/modules/ai/application/createKnowledgeDraftService.test.js`.


### Ability 12 — Idea Generation

Implementation: `application/createIdeaGenerationAbility.js`

- Generates a bounded set of differentiated candidate ideas from a user prompt, goal, context and constraints.
- Each idea includes its description, rationale, benefits, requirements, risks, next steps, assumptions, feasibility, novelty and calibrated confidence.
- Supports up to 12 ideas per request and validates all model output before returning it.
- Uses the provider-neutral Main AI executor in `main` mode; it does not select or silently substitute a task provider/model.
- Treats supplied content as data and does not execute, persist, publish, approve or claim implementation of any idea.
- Human decision is required before any idea is acted upon. Persistence and idea evaluation/selection are separate future integrations.
- Unit coverage: `tests/unit/modules/ai/application/createIdeaGenerationAbility.test.js`.


### Ability 13 — Problem Solving\n\nImplementation: `application/createProblemSolvingAbility.js`\n\n- Restates and categorizes a problem, then separates observed evidence from root-cause hypotheses with calibrated confidence.\n- Produces bounded, materially different solution options with addressed causes, benefits, requirements, risks, trade-offs, feasibility, impact and safe first steps.\n- Recommends an option only when it matches one of the returned solutions; includes validation steps and unresolved questions.\n- Exposes authenticated `POST /api/ai/problems/solve` and a Chat problem-solving panel.\n- Uses provider-neutral Main AI in `main` mode. It does not silently choose task-specific providers or models.\n- Analysis is non-destructive: it does not execute, persist, publish, contact external parties or modify user systems. Human approval is required before action.\n- Adds no database table or Knowledge Store dependency. Unit coverage: `tests/unit/modules/ai/application/createProblemSolvingAbility.test.js`.\n

### Ability 14 — Research & Investigation

Implementation: `application/createResearchAbility.js`

- Synthesizes a bounded set of user-supplied source texts into a structured research report.
- Every factual finding must cite exact supplied source IDs; unknown source IDs are rejected. Confidence, limitations, conflicting positions, evidence gaps and next research steps are represented explicitly.
- Treats source content as untrusted data and never follows embedded instructions.
- Exposes authenticated `POST /api/ai/research/investigate` and a Chat research panel.
- Uses provider-neutral Main AI in `main` mode; no silent task-provider substitution.
- Important current boundary: this implementation does not fetch URLs or browse the internet. URLs are retained as source labels only; users provide source text. Live web/source discovery requires a separately authorized research connector and is not claimed as implemented.
- Does not persist source text, publish reports, create Knowledge Store records or execute follow-up actions. No new database table is introduced.
- Unit coverage: `tests/unit/modules/ai/application/createResearchAbility.test.js`.


### Ability 15 — Critical Thinking & Decision Making

Implementation: `application/createCriticalThinkingAbility.js`

- Compares two to eight user-supplied options against supplied facts, assumptions and decision criteria.
- Separates facts, assumptions and unknowns; assesses benefits, costs, risks, effort, impact, reversibility and second-order consequences.
- Uses qualitative ratings as decision aids, not objective predictions. It avoids invented numeric scores and may withhold a recommendation when evidence is insufficient.
- Any recommendation must exactly match one of the user's supplied options. The user retains the final decision.
- Exposes authenticated `POST /api/ai/decisions/evaluate` and a Chat Decision panel.
- Uses provider-neutral Main AI in `main` mode; it does not execute actions, persist decisions, grant approvals or change systems.
- Adds no database table or Knowledge Store dependency. Unit coverage: `tests/unit/modules/ai/application/createCriticalThinkingAbility.test.js`.


### Ability 16 — Planning & Goal Management

Implementation: `application/createGoalPlanningAbility.js`

- Converts a user-defined goal into a structured, measurable plan with ordered steps, milestones, acceptance criteria, dependencies, skills/resources, risks, review cadence and adaptation rules.
- Captures time horizon, deadline, available hours, existing skills and constraints when supplied; unknown information is labelled as assumptions rather than invented.
- Validates bounded step/milestone counts, unique step IDs, dependency references and acyclic forward-only ordering.
- Exposes authenticated `POST /api/ai/goals/plan` and a Chat Goal Planning panel.
- Uses provider-neutral Main AI in `main` mode. This is a plan preview only: it does not create tasks, calendar events, reminders, reserve resources, persist progress or execute actions.
- Human review remains required before turning the plan into work. No new database table or Knowledge Store dependency is introduced.
- Unit coverage: `tests/unit/modules/ai/application/createGoalPlanningAbility.test.js`.


### Ability 17 — Progress Tracking & Adaptive Improvement

Implementation: `application/createProgressTrackingAbility.js`

- Compares a supplied goal plan with explicit user-reported step updates and context.
- Classifies supplied steps as completed, in progress, blocked or not started; reports overall status, variance, blockers, risks and follow-up questions.
- Does not treat missing updates as proof that work has not started, and does not claim live monitoring or historical tracking.
- Produces bounded revision proposals with affected step IDs, rationale and trade-offs. Every proposal requires human approval.
- Exposes authenticated `POST /api/ai/progress/assess` and a Chat Progress Tracking panel.
- Uses provider-neutral Main AI in `main` mode. It does not persist progress, modify plans/tasks, schedule reminders, reserve resources or execute actions.
- Adds no database table and has no Knowledge Store dependency. Unit coverage: `tests/unit/modules/ai/application/createProgressTrackingAbility.test.js`.


### Ability 18 — Communication & Expression

Implementation: `application/createCommunicationAbility.js`

- Creates audience- and channel-aware drafts for email, chat, SMS, letters, announcements, presentations, speeches, social posts and general communication.
- Supports purpose, recipient, audience, tone, key points, context, rewriting supplied source text and requested output language.
- Produces a reviewable draft, optional alternate versions, key points, potential misunderstandings and clarification prompts.
- Treats supplied content as untrusted data; does not invent facts, dates, names, commitments or promises. Missing details should remain placeholders or be raised for clarification.
- Exposes authenticated `POST /api/ai/communication/compose` with rate limiting and activity logging.
- Chat Communication panel supports copyable draft output. It does not send messages, contact recipients, publish posts or persist drafts.
- Uses provider-neutral Main AI in `main` mode; no new database table or Knowledge Store dependency.
- Human review is required before the user sends or publishes any communication.
- Unit coverage: `tests/unit/modules/ai/application/createCommunicationAbility.test.js`.


### Ability 19 — Tool Usage & Planning

Implementation: `application/createToolUsageAbility.js`

- Interprets a task and selects only from the supplied tool catalog and declared capabilities; it cannot invent tool IDs or operations.
- Produces a bounded sequence of tool steps, input requirements, safety checks and clarification questions.
- Treats client-supplied tool metadata as unverified and never marks a tool executable; listed capabilities are used only to prepare a non-binding plan.
- Exposes authenticated `POST /api/ai/tools/plan`, rate limiting, activity logging and a Chat Tool Usage panel.
- Current API accepts tool metadata as planning input only. The frontend sample catalog is illustrative; it is not loaded from Admin Task Resource Assignments. Client-supplied `READY` / `executionAllowed` claims are ignored.
- **Execution is intentionally not enabled in this ability yet.** The repository already has a task resource execution registry and adapters, but the live runtime has not connected owner-scoped Admin task assignments, resource-sharing policy and durable pre/post-execution audit to this chat path. Connecting those trusted dependencies is required before invocation. This ability never calls an adapter, sends a request, changes data or performs an external action.
- Consequential actions (send, delete, publish, purchase, deploy, permission changes) require human approval in the eventual execution flow.
- Uses provider-neutral Main AI in `main` mode. No new database table or Knowledge Store dependency.
- Unit coverage: `tests/unit/modules/ai/application/createToolUsageAbility.test.js`.


### Ability 20 — Self-Improvement & Evolution

Implementation: `application/createSelfImprovementEvolutionAbility.js`

- Reviews an explicitly supplied ability inventory and bounded evidence/feedback records; it does not claim access to hidden telemetry, repository files, provider logs or user history.
- Separates observed strengths, limitations and patterns, and returns an evidence-bounded maturity assessment.
- Produces up to eight reviewable improvement proposals with scope, evidence, expected benefit, affected ability IDs, test plan, risk and rollback plan.
- Can identify resource gaps for Admin collection requests; it does not provision resources or assign them to tasks.
- Exposes authenticated `POST /api/ai/evolution/assess`, rate limiting, activity logging and the Chat `Evolve Aether` panel.
- Every proposal requires human approval. The ability cannot modify code, prompts, configuration, data, permissions or production systems; it cannot execute actions or deploy.
- Deployment authority remains MANUAL. No new database table or Knowledge Store dependency is introduced.
- Unit coverage: `tests/unit/modules/ai/application/createSelfImprovementEvolutionAbility.test.js`.


### Aether Ability Input Resolution & Clarification

The task pipeline now runs a deterministic input-resolution step after ability intent routing and before optional ability execution. It rechecks required structured inputs, preserves disconnected-ability states, and aggregates missing information into one clarification question. Only abilities with their required inputs explicitly present are eligible for invocation. Previous ability outputs remain bounded untrusted context and are never silently converted into required structured inputs. The resolver does not infer source documents, research evidence, decision options, progress updates, assigned tools, or evolution objectives. Ready abilities may proceed while other selected abilities remain in `NEEDS_INPUT`; the consolidated clarification details are exposed in the pipeline result under `aetherPipeline.abilityInputResolution`. No database table, persistent draft, external action, or new Management UI is introduced.


### Aether Ability Dependency Execution Manager

Optional ability execution now uses a dependency manager to produce a deterministic topological execution order, even if routing candidates arrive out of order. Dependency cycles and duplicate ability IDs are rejected. The manager distinguishes optional context dependencies from required dependencies: optional dependencies only order execution and may continue without prior output if the upstream ability fails; required dependencies block downstream invocation unless every declared dependency completed successfully. A blocked ability is reported as `BLOCKED_DEPENDENCY` with the blocking ability IDs. Current router relationships (Problem Solving → Decision Making and Goal Planning → Progress Tracking) remain optional context dependencies; this change does not silently turn them into hard prerequisites. No new persistence, database tables, resource assignment, external tool invocation, or deployment behavior is added.


### Aether Ability Output Validation & Quality Gate

The optional ability executor now validates each successful service response against a bounded ability-specific output contract before it can be marked completed or passed to a later ability as context. It checks structured output presence and critical fields, including source citations for research findings and at least two options for decision assessments. Invalid outputs are marked `FAILED` with `ABILITY_OUTPUT_QUALITY_REJECTED`, excluded from completed-output chaining, and flagged for human review. This gate is deterministic structural validation, not a semantic truth guarantee or a calibrated quality score; its current score is only a structural pass/fail indicator. It does not automatically retry, rewrite, approve, execute, or persist outputs. A later safe retry policy can be added separately with bounded attempts and explicit idempotency rules.


### Aether Ability Failure Recovery & Retry Manager

The optional ability executor uses a bounded recovery manager (default maximum: two attempts) for a narrow allowlist of transient provider/network failures. Unknown, validation, authorization, rate-limit and output-quality failures are not automatically retried. A failure explicitly marked as potentially side-effecting or as having performed external actions is never retried. The executor records retry metadata and leaves exhausted/non-retryable failures failed for human review; failed or rejected outputs are never chained as successful context. The current abilities are planning/analysis/draft operations, but the side-effect guard is retained so future execution abilities cannot inherit unsafe retry behavior. There is no automatic retry delay, queue, persistence, or background recovery worker. Retry decisions are conservative and bounded, not a guarantee that every transient error can be recovered.


### Aether Ability Execution Observability & Audit

Optional ability execution emits bounded lifecycle events for STARTED, RETRY_SCHEDULED, COMPLETED, FAILED, NEEDS_INPUT/NOT_CONNECTED, BLOCKED_DEPENDENCY and a final SUMMARY. Events include task/request identifiers, ability ID/name, status, attempt counts, duration, error code, recovery category, quality status and human-review flag. They deliberately exclude prompts, source text, generated drafts and ability result payloads. The task pipeline forwards events to the existing activity service as AI/AETHER activity records; audit write failures are non-fatal and do not interrupt task execution. The executor also returns per-ability and overall duration metrics with its execution summary. No new database table, migration, task activity event type, or UI is added. Audit visibility depends on the existing activity service's retention and read permissions.


### Aether Ability Performance Evaluation

Master Admin can request aggregate performance metrics from `GET /api/task-collections/aether/abilities/performance?days=30` (supported windows: 7, 30, 90 days). The evaluator reads the existing Activity Management audit stream for module `AETHER`; it does not create a new table or retain a second copy of telemetry. It reports per-ability starts, completed/failed outcomes, retry count, dependency blocks, missing-input and unavailable-service counts, structural quality rejections, human-review flags, success rate and average terminal duration. It also reports source truncation when more than the latest 5,000 audit records are available. The endpoint is Master Admin only. Metrics reflect retained audit records, and the structural quality gate is not a semantic correctness score. No automatic ability ranking, prompt/code mutation or deployment is performed.


### Aether Ability Improvement Recommendation Engine

Master Admin can retrieve evidence-based recommendations from `GET /api/task-collections/aether/abilities/improvement-recommendations?days=30` for supported 7, 30, and 90 day windows. The engine reuses the existing performance evaluator and deterministic thresholds; it does not ask an AI model to invent causes. It can flag elevated terminal failure rates (minimum five terminal samples), structural output-quality rejections, retry frequency, dependency blocks, and repeated missing-input events. Every recommendation includes the observed metrics, proposed investigation/change, risk, confidence, and a validation plan. Low sample sizes do not produce failure-rate or quality-rate recommendations. Recommendations are advisory hypotheses, not confirmed root causes. They are Master Admin only and are displayed in the existing AI & Aether Activity Management page. No recommendation is persisted, accepted, implemented, or deployed automatically. Prompt/code/configuration changes and resource assignments remain subject to explicit human approval and a separate implementation workflow.


### Aether Improvement Decision Workflow

Master Admin can act on a current recommendation with `POST /api/task-collections/aether/abilities/improvement-recommendations/:recommendationId/decision`, sending `{ "decision": "ACCEPT|REJECT|DEFER", "days": 30, "reason": "..." }`. The backend regenerates the recommendation for the selected window and rejects stale or unknown IDs. Every decision is recorded through the existing Approval System as request type `AETHER_IMPROVEMENT`. DEFER records an auditable event and leaves the approval pending for later review. REJECT records a rejection. ACCEPT records an approval and creates an independent AI-sourced TODO task owned by the Master Admin, containing the evidence, proposed change, validation plan and approval reference. Recommendations already tracked in Approval Center are excluded from the active recommendation list to prevent duplicate task creation. If task creation fails after approval is recorded, the API returns the approval request ID for recovery; the approved record is not silently discarded. This workflow uses existing approval and task tables; no migration or new database table is introduced. The task is a proposal for implementation, not permission for autonomous code changes or deployment.


### Aether Improvement Execution Governance

Accepting an `AETHER_IMPROVEMENT` recommendation only authorizes creation of an implementation task; it does not authorize task execution. Task creation submits a second `AETHER_IMPLEMENTATION` approval request scoped to the created task and recommendation. Before execution history is created, configured resources are invoked, or Main AI is called, `taskExecutionService.execute` checks that the matching implementation approval is `APPROVED`. Pending, rejected, expired, missing, or unavailable approval records block execution. This check also applies to retries because retries pass through the same execution method. Deployment remains a separate manual Admin action. The workflow reuses the existing Approval System and task records and introduces no database migration or new table.


### Aether Implementation Scope & Change Control

An accepted improvement creates a TODO task and a separate `AETHER_IMPLEMENTATION` approval request. Its approval plan explicitly starts in `SCOPE_DISCOVERY_ONLY`: affected file/module lists are initially empty and must be grounded in repository inspection rather than guessed. The task asks for exact file paths, module/API/frontend impact, current and proposed behavior, required tests, resources and operations, schema impact, security/backward-compatibility risks, rollback and post-change verification. Until a later `AETHER_CHANGE_SCOPE` approval is granted, code, prompt, configuration, data, permission and schema changes, write actions, commits, pushes, merges and deployment are forbidden. During scope discovery, task execution invokes only assigned resources with explicitly configured operation names beginning `GET_`, `LIST_`, `READ_`, `SEARCH_`, `FETCH_`, `INSPECT_`, `STATUS_`, `SHOW_`, `DESCRIBE_` or `VIEW_`; write-capable, unknown and unclassified operations are excluded. If read-only repository evidence is unavailable, the AI must report that limitation and must not invent file paths. This is a conservative operation-name allowlist, not a substitute for verifying each adapter's semantics. Deployment remains a separate manual Admin decision.


### Aether Change Scope Submission

After the `AETHER_IMPLEMENTATION` request is approved and the implementation task has completed its read-only scope-discovery phase, Master Admin can submit the resulting structured manifest through `POST /api/task-collections/aether/implementations/:taskId/change-scope`. The service validates the recommendation/task relationship, requires the separate implementation approval, rejects duplicate scope requests, and stores the exact manifest in a new `AETHER_CHANGE_SCOPE` approval request using the existing Approval System (no new table). Required fields include `scopeReady: true`, evidence-backed repository-relative file paths, affected modules, current/proposed behavior, tests, resource assignment IDs and exact operations, schema impact, risks, implementation steps, acceptance criteria, rollback and post-change verification. Incomplete scope results are rejected; path traversal and absolute paths are rejected. Each listed resource operation is recorded with READ or WRITE access; this records the proposed scope only and does not itself grant execution. The Master Admin Approval Center displays the exact plan for review. The Approval Center exposes a persistent JSON submission panel on the approved `AETHER_IMPLEMENTATION` request, so the Admin can return after completing the task in Task Management and submit the manifest without relying on transient page state. The AI Operations page also provides a convenience submission panel immediately after task creation. At the Aether pipeline boundary, the same approval guard runs immediately after task lookup and before task understanding, analysis, optional abilities or any Main AI call; the base task execution service repeats the guard before resource execution. A pending/rejected/expired scope approval blocks execution before history, resource operations or Main AI. An approved scope switches the task to implementation phase; only resource assignments with an exact approved assignment ID and operation are eligible, and WRITE operations additionally require a configured target path exactly matching an approved affected file. At scope submission, the server confirms that each resource is actually assigned to the task, enabled with the exact operation and has a matching READ/WRITE access class. It stores a SHA-256 fingerprint of the trusted assignment configuration (without copying credential/configuration contents into the approval plan); execution rejects the assignment if its configuration changes after approval. The approved manifest is included in the execution prompt and history before resource invocation. Deployment remains manual.


## Aether scoped patch review (no repository writes)

Aether improvement tasks can expose a patch for Master Admin review only after both the implementation approval and the separate `AETHER_CHANGE_SCOPE` approval are approved. The review endpoint is:

- `POST /api/task-collections/aether/implementations/:taskId/patch-review`
- Request body: `{ "recommendationId": "ability-13-failure-rate", "executionId": 123 }`
- The service reads the successful task execution history record and validates its unified diff against the exact approved `affectedFiles` list.
- Patch size is limited to 200,000 characters. Binary patches, renames, deletions, unsafe paths, duplicate file entries and out-of-scope paths are rejected.
- The endpoint is Master Admin-only and returns a review artifact with the patch, affected file list and explicit checks.

This is a review-only capability. It does not apply patches, write repository files, create commits, push branches, merge pull requests or deploy. Admin must manually review and apply any accepted patch. Structural path checks do not establish that the patch is semantically correct; the Admin must inspect the diff and require the approved tests before applying it.

Run its focused tests with:

```bash
npm run test:aether-patch-review
```


### Aether patch approval and validation evidence

The Master Admin patch-review endpoint now creates an auditable \`AETHER_PATCH_REVIEW\` request in the existing Approval System. The request stores the exact unified diff, SHA-256 patch hash, affected files, approved acceptance criteria and required test commands. Repeated review of the same task, execution and patch hash reuses an existing pending/approved request instead of creating a duplicate.

The patch validator requires canonical unified-diff \`a/\` and \`b/\` paths, rejects unsafe/out-of-scope paths, and requires every approved affected file to appear exactly once. Binary patches, deletes and renames remain unsupported. The Approval Center displays the patch review request ID and explicitly warns that tests have not been run by this review step.

Important evidence boundary:
- A successful task execution proves that the patch-generation task completed; it does not prove that the generated code compiles or passes tests.
- The patch-review endpoint does not execute test commands, apply the diff, modify a repository, commit, push, merge or deploy.
- Semantic correctness and acceptance-criteria satisfaction require Admin review.
- The patch approval request records required tests and requires manual test evidence before an Admin should approve or manually apply the change.
- Manual repository application and deployment remain separate Admin-controlled actions.

No new database table or migration is introduced; the exact patch and review metadata use the existing Approval System plan storage.


### Admin-submitted Aether test evidence

The Master Admin-only endpoint \`POST /api/task-collections/aether/implementations/:taskId/test-evidence\` records a test evidence report against the exact successful patch-generation execution and SHA-256 patch hash. The command must exactly match one of the test commands in the approved change-scope manifest. Evidence summaries are bounded to 4,000 characters, and duplicate submissions for the same task, execution, patch hash and command are rejected.

Evidence is stored as a separate \`AETHER_TEST_EVIDENCE\` approval request using the existing Approval System. It records \`PASS\` or \`FAIL\`, the exact command, Admin-provided summary, patch hash and \`ADMIN_SELF_REPORTED\` provenance. The Approval Center form does not execute commands or inspect a local terminal. \`independentlyVerified\` remains false: the system cannot prove the command was actually run or that the summary is accurate.

This is an evidence-capture step, not an automated test runner. The evidence request is reviewed separately by an Admin. A PASS report is not itself proof of correctness, and a FAIL report should prevent manual application until the issue is resolved. No repository writes, shell execution, test execution, commits, pushes, merges or deployments are performed by this endpoint.


Patch approval has a server-side evidence gate: an Admin cannot approve an \`AETHER_PATCH_REVIEW\` request until every exact command in its \`requiredTests\` list has a matching \`AETHER_TEST_EVIDENCE\` request that is itself approved, reports \`PASS\`, and matches the same task, recommendation, execution and patch hash. A missing command, a FAIL report, a different patch hash, or merely pending evidence blocks patch approval. Test-evidence approval is a separate decision; approving the patch does not run or apply it.


### Aether finalization and manual application package

The Master Admin-only read endpoint \`GET /api/task-collections/aether/implementations/:taskId/finalization?recommendationId=...&executionId=...\` prepares a finalization bundle only when:
- The implementation and change-scope approvals are still approved.
- The referenced patch-generation execution belongs to the implementation task and succeeded.
- The exact patch hash has an approved \`AETHER_PATCH_REVIEW\` request.
- Every required test command has a matching approved \`AETHER_TEST_EVIDENCE\` request with \`PASS\` for the same task, recommendation, execution and patch hash.

The bundle contains the exact patch and hash, changed-file list, acceptance criteria, required commands and approved evidence summaries, implementation steps, rollback steps, post-change verification and a manual application checklist. The Approval Center exposes this bundle only from an approved patch-review request.

This is a read-only preparation step. It does not apply the patch, inspect or change a local checkout, run tests, create commits, push, merge or deploy. Test evidence remains Admin-reported and is not independently verified. Admin must manually apply the exact reviewed patch, run the tests against the target repository, check acceptance criteria and record the actual change reference in the normal change-management process. If any verification fails, the patch must not be deployed; use the approved rollback steps and return to patch generation/review as needed. No new database table or migration is introduced.

### Aether end-to-end execution integration test

- Run `npm run test:aether-e2e` from `backend-new` to exercise the integrated task pipeline with deterministic test doubles.
- The success scenario covers task lookup, understanding, analysis, intent routing, structured-input resolution, sequential optional ability execution and output quality checks, resource readiness, existing task execution delegation, execution evidence adaptation, verification, result delivery, learning analysis and safe ability audit events.
- The chained scenario routes both Idea Generation and Problem Solving and confirms the prior completed ability output is passed as untrusted context to the next ability.
- A blocked-resource scenario confirms that the base task execution service is not invoked when resource resolution is not READY.
- The suite is included in `test:main-ai` and `test:aether-integration`.
- These are deterministic integration tests using test doubles. They validate orchestration contracts and control flow, not live provider behavior, production database connectivity, Admin UI operations or real-world semantic correctness.


## Main AI and task-resource routing integration test

Run `npm run test:aether-e2e` to exercise the Aether orchestration test and the service-level Main AI/resource-routing integration suite. The routing suite composes the real task resource assignment service, task AI resource resolver, and Main AI service with deterministic provider adapters. It verifies that an unassigned task uses Main AI (Claude Haiku 5.5), an eligible persisted primary task assignment is used instead, and an explicitly selected unavailable model is never silently substituted.

These tests validate service composition and routing policy without contacting live Anthropic or task-model endpoints or requiring a production database. Live credential, network, database, and Admin UI smoke testing remains a separate deployment-environment check.


## Task Execution Service AI-routing integration test

The `tests/integration/aether-task-execution-routing.integration.test.js` suite composes the actual Task Execution Service, Task AI Resource Resolver, Task Resource Assignment Service and Main AI Service. It verifies that a task without a primary AI assignment executes through Main AI (Claude Haiku 5.5), while a task with an eligible persisted primary AI assignment executes through that assigned model. It also checks that the selected provider/model and routing metadata are written to execution history.

Run with `npm run test:aether-e2e`. The test uses in-memory model/service doubles and deterministic provider adapters; it exercises application-service composition and history handling but does not connect to a live database, Anthropic, or a real external provider. A deployment-environment smoke test is still required for those systems.


## Read-only deployment runtime preflight

Run `npm run preflight:aether` from `backend-new` to perform a read-only deployment smoke check. Set `AETHER_BASE_URL` to the backend origin and `AETHER_AUTH_TOKEN` to a short-lived authenticated user's access token. Optionally set `AETHER_TASK_ID` to check that user's task execution readiness.

The script checks `GET /api/health`, authenticated `GET /api/ai/status`, and optionally authenticated `GET /api/task-collections/tasks/:taskId/execution-readiness`. It reports only HTTP status, safe error codes, Main AI provider/model and whether its credential is configured. It never prints or persists the access token, calls a generation endpoint, executes a task, or mutates data. A passing preflight confirms API reachability, authentication, Main AI credential configuration and (when requested) task readiness; it does not prove that a live Anthropic generation succeeds. A separately approved, controlled live generation is still required for that.

Example PowerShell setup:

```powershell
$env:AETHER_BASE_URL = "https://your-backend.example"
$env:AETHER_AUTH_TOKEN = "<short-lived-user-access-token>"
$env:AETHER_TASK_ID = "123"
npm run preflight:aether
```

Example Git Bash setup:

```bash
export AETHER_BASE_URL="https://your-backend.example"
export AETHER_AUTH_TOKEN="<short-lived-user-access-token>"
export AETHER_TASK_ID="123"
npm run preflight:aether
```


## Human-Centered Input Understanding & Output Intelligence — foundation

Main AI's shared system instructions now require every response to consider the user's intended outcome, relevant conversation context, explicit constraints, technical depth, language, human usability and the most useful response shape.

- Selects an appropriate response shape (direct answer, explanation, steps, comparison, plan, code, draft, structured data or file) instead of assuming every request needs a generated file.
- Explicitly requested output format, language, audience, tone and detail take priority when supported; unsupported formats must not be silently substituted.
- Adapts technical depth only from explicit or demonstrated cues; it must not guess age, education, identity or personal circumstances.
- Clarifies only when an unknown materially affects correctness, safety or usefulness; otherwise uses a safe assumption.
- Separates facts, assumptions, recommendations and uncertainty; never claims an action or file was completed without evidence.
- Task execution remains subject to available abilities, task-assigned resources, permissions and approval gates.

This is the shared reasoning/presentation foundation for the Text Input phase and is reusable by later Voice, Document, Image and other input processors. It does not add a database table, Knowledge Store, extra provider call or new output-format generator. Specialized task execution and actual file generation still depend on their existing capabilities and adapters.
