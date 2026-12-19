// Generated from docs/AETHER_FLOW_MICRO_DECOMPOSITION.md.
// These are design-level logical steps, not runtime execution telemetry.
export const aetherWorkflowMicroFlows = {
  "chat-assistant": {
    "title": "Core AI Assistant / Chat",
    "owner": "AETHER_AI",
    "steps": [
      "Open chat and resolve the current user/session context.",
      "Accept message, attachments and any explicit output/provider constraints.",
      "Validate input and resolve conversation context.",
      "Route the request to the assistant runtime and receive the response.",
      "Render response, supporting content and available message actions.",
      "Recover from validation/provider/network errors with retry or edit; preserve message state correctly."
    ]
  },
  "task-intake": {
    "title": "Task Intake & Understanding",
    "owner": "AETHER_AI",
    "steps": [
      "Receive a task request from Chat or an approved task entry point.",
      "Identify the user's desired outcome, scope and constraints.",
      "Resolve relevant conversation, management and attachment context.",
      "Detect missing or conflicting information.",
      "Create a normalized task-intent/context package.",
      "Continue to decomposition, or retain a clear blocked/needs-input state where essential information is absent."
    ]
  },
  "task-generation": {
    "title": "AI Task Generation",
    "owner": "AETHER_AI",
    "steps": [
      "Select the task-generation entry point and relevant management context.",
      "Collect the user's instruction and generation constraints.",
      "Build a generation request using the permitted AI generation path.",
      "Generate candidate task structure and descriptions.",
      "Validate generated fields, hierarchy and relationships.",
      "Preview and save the accepted task structure; show validation errors without silently saving invalid data."
    ]
  },
  "result-delivery": {
    "title": "Task Result Delivery",
    "owner": "AETHER_AI",
    "steps": [
      "Receive the execution result and its completion/partial/failure state.",
      "Assemble deliverables, evidence and relevant task metadata.",
      "Check that the result matches the requested delivery format.",
      "Present the result with a clear status and next action.",
      "Support available copy, preview, download, share or follow-up actions.",
      "If delivery is incomplete, explain what is missing and offer a valid recovery path."
    ]
  },
  "task-dependencies-queue": {
    "title": "Task Dependencies & Execution Queue",
    "owner": "AETHER_AI",
    "steps": [
      "Read task hierarchy and declared dependencies.",
      "Validate dependency references and detect invalid/circular relationships.",
      "Determine which tasks are ready, waiting or blocked.",
      "Order eligible work according to dependency and priority rules.",
      "Enqueue or release eligible work through the actual execution mechanism.",
      "Re-evaluate queue state when dependencies complete, fail, change or are cancelled."
    ]
  },
  "task-analysis-decomposition": {
    "title": "Task Analysis & Decomposition",
    "owner": "AETHER_AI",
    "steps": [
      "Receive normalized task intent and context.",
      "Identify the expected deliverable and acceptance conditions.",
      "Break the work into bounded, actionable steps.",
      "Identify dependencies, risks, required inputs and resource types.",
      "Validate that the plan is sufficiently complete and coherent.",
      "Return the decomposition or mark unresolved blockers explicitly."
    ]
  },
  "execution-planning": {
    "title": "Execution Planning",
    "owner": "AETHER_AI",
    "steps": [
      "Receive validated task steps.",
      "Resolve execution constraints, priority and permitted resource policy.",
      "Map steps to abilities and execution methods.",
      "Establish step order, dependencies and checkpoints.",
      "Produce an execution plan with expected outputs and verification criteria.",
      "Send the plan to readiness/resource resolution; revise if a dependency cannot be satisfied."
    ]
  },
  "task-execution": {
    "title": "Task Execution",
    "owner": "AETHER_AI",
    "steps": [
      "Accept an approved/eligible execution plan.",
      "Confirm current readiness and authorization for the selected execution path.",
      "Initialize the execution context and required inputs.",
      "Execute one step at a time using the resolved resource/ability.",
      "Capture actual output, status, errors and evidence per step.",
      "Continue, pause, retry, stop or report partial completion based on real execution outcomes."
    ]
  },
  "output-quality": {
    "title": "Output Quality Gate",
    "owner": "AETHER_AI",
    "steps": [
      "Receive the produced output and acceptance criteria.",
      "Check completeness against the requested deliverable.",
      "Check correctness, consistency, readability and required formatting.",
      "Check safety, policy and task-specific constraints.",
      "Return pass, pass-with-limitations or fail with actionable findings.",
      "Route failed output for correction/re-execution; never label unchecked output as verified."
    ]
  },
  "execution-verification": {
    "title": "Execution Evidence & Verification",
    "owner": "AETHER_AI",
    "steps": [
      "Identify which claims or steps require evidence.",
      "Collect outputs, logs, references or tool results actually produced.",
      "Match evidence to the relevant execution step and acceptance condition.",
      "Verify evidence validity and flag missing or contradictory evidence.",
      "Record verification result and provenance where durable history is required.",
      "Return verified, partially verified or unverified status to result delivery."
    ]
  },
  "resource-discovery": {
    "title": "Resource Discovery",
    "owner": "AETHER_AI",
    "steps": [
      "Read the task plan's required resource types and capabilities.",
      "Search resources assigned to the task first.",
      "Check eligible configured defaults/core utilities according to the Hybrid Policy.",
      "Compare resource capability, availability and constraints with the task requirement.",
      "Produce a resource-readiness report per required resource.",
      "Hand missing or unavailable requirements to resource resolution; do not invent availability."
    ]
  },
  "resource-resolution": {
    "title": "Resource Resolution & Readiness",
    "owner": "AETHER_AI",
    "steps": [
      "Receive the discovery report and task resource policy.",
      "Resolve explicit user-selected provider/model constraints first.",
      "Resolve task-assigned resources and permitted default resources.",
      "Detect missing provider, model, utility, functionality, tool or setup requirements.",
      "Create/reuse the Shared Resource Collection Request when Admin provisioning is needed.",
      "Hold execution in a visible waiting/blocked state until the required resource becomes available or the request is cancelled; never silently substitute an unavailable user-selected resource."
    ]
  },
  "ability-routing": {
    "title": "Aether Ability Routing",
    "owner": "AETHER_AI",
    "steps": [
      "Receive task intent and decomposition.",
      "Identify the capability types required for each step.",
      "Match steps to available Aether abilities.",
      "Check ability prerequisites and resource dependencies.",
      "Produce a routing decision and ordered ability invocation plan.",
      "Route unsupported or unavailable capability requirements to an explicit limitation/resource path."
    ]
  },
  "optional-abilities": {
    "title": "Optional AI Abilities",
    "owner": "AETHER_AI",
    "steps": [
      "Determine whether an optional ability materially helps the task.",
      "Select only relevant abilities (research, reasoning, planning, communication, tool use, etc.).",
      "Prepare the minimum required input/context for each ability.",
      "Invoke the ability and capture its output.",
      "Combine and reconcile outputs with the main task context.",
      "Skip optional abilities when unnecessary; handle ability failure without falsely failing unrelated work."
    ]
  },
  "execution-learning": {
    "title": "Execution Learning",
    "owner": "AETHER_AI",
    "steps": [
      "Receive completed/partial execution records and feedback.",
      "Separate observed facts, user feedback and AI-generated assumptions.",
      "Extract reusable learning signals and failure patterns.",
      "Check privacy, relevance and duplication before retention.",
      "Store eligible learning through the approved knowledge/learning contract.",
      "Make learning available for future evaluation without automatically changing production behavior."
    ]
  },
  "knowledge-acquisition": {
    "title": "Knowledge Acquisition & Drafting",
    "owner": "AETHER_AI",
    "steps": [
      "Receive a knowledge question or acquisition goal.",
      "Define the scope, source types and expected knowledge output.",
      "Discover and collect permitted source material.",
      "Extract facts, concepts and source provenance.",
      "Create a structured knowledge draft and identify uncertainty.",
      "Submit for review/retention through the knowledge contract; do not present an unreviewed draft as established knowledge."
    ]
  },
  "idea-generation": {
    "title": "Idea Generation Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Identify the problem, goal or creative prompt.",
      "Resolve constraints and intended audience/context.",
      "Generate diverse candidate ideas.",
      "Group, clarify and compare candidates.",
      "Return selected ideas with rationale and next actions.",
      "Allow refinement or regeneration from user feedback."
    ]
  },
  "problem-solving": {
    "title": "Problem Solving Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Define the problem and desired state.",
      "Gather known facts, constraints and evidence.",
      "Identify root causes and assumptions.",
      "Generate and compare possible solutions.",
      "Recommend an actionable approach with risks and trade-offs.",
      "Track unresolved unknowns and revise when new evidence arrives."
    ]
  },
  "research": {
    "title": "Research Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Clarify the research question and scope.",
      "Define source requirements and freshness needs.",
      "Discover and collect relevant sources.",
      "Extract and cross-check findings.",
      "Synthesize findings with citations/provenance and uncertainty.",
      "Deliver the research result and identify gaps requiring more research."
    ]
  },
  "critical-thinking": {
    "title": "Critical Thinking Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Identify the claim, decision or argument to evaluate.",
      "Separate facts, assumptions, interpretations and unknowns.",
      "Test logical consistency and evidence quality.",
      "Consider counterexamples and alternative explanations.",
      "Produce a balanced assessment with confidence limits.",
      "Re-evaluate when new evidence or changed assumptions appear."
    ]
  },
  "goal-planning": {
    "title": "Goal Planning Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Capture the goal and intended outcome.",
      "Check scope, timeframe and constraints.",
      "Break the goal into milestones and tasks.",
      "Identify dependencies, resources and measurable indicators.",
      "Present the plan for user acceptance or revision.",
      "Track accepted milestones through the progress workflow."
    ]
  },
  "progress-tracking": {
    "title": "Progress Tracking Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Resolve the goal/task and its baseline plan.",
      "Read actual task and milestone states.",
      "Compare actual progress with expected progress.",
      "Identify delays, blockers and changed dependencies.",
      "Present progress and recommended next actions.",
      "Refresh tracking when real task state changes; do not fabricate progress."
    ]
  },
  "communication": {
    "title": "Communication Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Identify communication purpose, recipient context and channel.",
      "Resolve tone, language and required content constraints.",
      "Draft the communication.",
      "Check clarity, completeness and appropriateness.",
      "Present the draft for review or use the explicitly authorized send path.",
      "Support revision and preserve the distinction between draft and sent message."
    ]
  },
  "tool-usage": {
    "title": "Tool Usage Ability",
    "owner": "AETHER_AI",
    "steps": [
      "Identify the task operation that requires a tool.",
      "Find a configured, permitted tool that supports the operation.",
      "Check permissions, inputs and resource readiness.",
      "Invoke the tool through its approved adapter.",
      "Capture tool output, errors and provenance.",
      "Validate the result before using it in the task; handle unavailable tools through resource resolution."
    ]
  },
  "content-creation": {
    "title": "Content Creation Capability Area",
    "owner": "AETHER_AI",
    "steps": [
      "Identify content type, audience, purpose and delivery format.",
      "Gather brief, references, constraints and source material.",
      "Plan content structure and production steps.",
      "Create the content using relevant abilities and file capabilities.",
      "Review accuracy, originality, quality and format requirements.",
      "Deliver editable output and support revision/export; unsupported formats remain explicit."
    ]
  },
  "professional-capabilities": {
    "title": "Professional Capabilities",
    "owner": "AETHER_AI",
    "steps": [
      "Identify profession/domain and requested professional outcome.",
      "Resolve applicable standards, role expectations and skill context.",
      "Map work to reusable professional tasks and required knowledge.",
      "Execute the relevant domain workflow and produce deliverables.",
      "Evaluate against domain-specific quality criteria.",
      "Record reusable templates/learning only through approved knowledge governance; this capability remains planned until verified."
    ]
  },
  "file-processing": {
    "title": "Universal File Processing",
    "owner": "AETHER_AI",
    "steps": [
      "Identify file type, size, source and requested operation.",
      "Validate file safety, access and configured processing limits.",
      "Select the format adapter and operation (read, extract, create, edit, convert, validate or preview).",
      "Process the file and capture structured output/artifacts.",
      "Validate output integrity and provide preview where supported.",
      "Return the artifact or a clear unsupported/failed/limit-exceeded state; complete formats one by one rather than claiming universal support prematurely."
    ]
  },
  "provider-model-lifecycle": {
    "title": "AI Provider & Model Lifecycle",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Open provider/model administration and load authorized registry data.",
      "Add or select a provider and configure its supported connection details.",
      "Discover or enter supported models and their capabilities.",
      "Validate credentials/configuration and test provider/model health.",
      "Activate, deactivate or update routing with required authorization and audit.",
      "Monitor usage/health and recover from failed or expired configurations."
    ]
  },
  "provider-setup": {
    "title": "Provider Setup & Integration",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Select the provider integration to configure.",
      "Collect required setup fields and credentials securely.",
      "Validate required fields and credential handling.",
      "Establish/test the provider connection.",
      "Save the verified setup through the existing secure backend path.",
      "Show ready, invalid, disconnected or permission-denied state and provide safe reconfiguration."
    ]
  },
  "classification-management": {
    "title": "Human Activity & Classification Management",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Select the classification domain/type.",
      "Browse/search existing records and aliases.",
      "Create or edit eligible classification values with validation.",
      "Resolve relationships and duplicate/conflict cases.",
      "Save through the classification API and preserve protected linked-record rules.",
      "Show impact/usage and prevent destructive changes when relationships prohibit them."
    ]
  },
  "ai-profile-configuration": {
    "title": "AI Profiles & Assistant Configuration",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Select the assistant/profile configuration scope.",
      "Load current settings and provider/model capabilities.",
      "Edit allowed behavior, defaults and constraints.",
      "Validate compatibility and required fields.",
      "Save and activate according to authorization policy.",
      "Show effective configuration and recover from invalid or failed updates."
    ]
  },
  "ai-operations-monitoring": {
    "title": "AI Operations & Usage Monitoring",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Select monitoring scope and time range.",
      "Load actual provider, model, execution and activity telemetry.",
      "Filter and inspect usage, latency, errors and cost indicators where available.",
      "Drill into a specific execution/activity record.",
      "Identify anomalies and link to the relevant operational workflow.",
      "Display unavailable telemetry honestly; monitoring views must not synthesize fake metrics."
    ]
  },
  "approval-governance": {
    "title": "Approvals & Protected Change Governance",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Receive an approval-required request/change.",
      "Verify requester, scope, permissions and supporting context.",
      "Review impact, risk and evidence.",
      "Approve, reject or request revision according to policy.",
      "Persist the decision and audit record.",
      "Notify the owning workflow and expose its next state; never imply approval before persistence succeeds."
    ]
  },
  "audit-activity": {
    "title": "Audit & Activity Recording",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Receive an auditable system or administrative event.",
      "Resolve actor, action, target and timestamp.",
      "Record the event through the approved audit/activity mechanism.",
      "Apply access controls to audit search and detail views.",
      "Search/filter and inspect event history.",
      "Preserve audit integrity and show unavailable/retention-limited records accurately."
    ]
  },
  "notifications": {
    "title": "Admin Notifications",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Receive a notification event from an authorized workflow.",
      "Resolve recipient and delivery preferences.",
      "Create/persist the notification when required.",
      "Present unread/read state in the Admin workspace.",
      "Open the related request or operational context.",
      "Handle delivery failure, duplicate events and empty notification states."
    ]
  },
  "database-operations": {
    "title": "Database Connectivity & Operations",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Open database operations and load configured connection health.",
      "Identify the active primary database and connection status.",
      "Inspect permitted health/schema/operation information.",
      "Preview risky operations and their scope before any execution.",
      "Require explicit authorization/approval for protected operations.",
      "Record outcomes and errors; never trigger migration, reset or destructive actions implicitly."
    ]
  },
  "diagnostics": {
    "title": "Application Diagnostics",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Select diagnostic scope or reported issue.",
      "Collect available application/runtime diagnostic signals.",
      "Correlate errors with relevant modules and time range.",
      "Present evidence and likely affected workflows.",
      "Provide safe troubleshooting actions or escalation path.",
      "Distinguish confirmed facts from hypotheses; do not claim a fix without verification."
    ]
  },
  "system-monitoring": {
    "title": "System Monitoring & Recovery",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Load actual infrastructure/service health.",
      "Identify degraded, unavailable or recovering components.",
      "Inspect dependent services and affected workflows.",
      "Select an authorized recovery procedure.",
      "Execute only approved operational actions and capture outcomes.",
      "Re-check health and show recovered, degraded or unresolved state."
    ]
  },
  "security-management": {
    "title": "Security & Encryption Management",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Open security settings with required Admin authorization.",
      "Load current security/encryption configuration without exposing secrets.",
      "Review the target control and its dependencies/impact.",
      "Validate proposed configuration and prerequisites.",
      "Apply protected changes through secure backend services with audit.",
      "Verify effective state and provide recovery guidance without leaking credentials."
    ]
  },
  "admin-settings": {
    "title": "Admin System Configuration",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Select the settings category.",
      "Load current authorized configuration.",
      "Edit supported settings and explain their scope.",
      "Validate values and dependencies.",
      "Save through the existing settings persistence path.",
      "Show saved/effective state or a recoverable validation/save error."
    ]
  },
  "feature-management": {
    "title": "Feature & Capability Management",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Browse the registered feature/capability catalogue.",
      "Inspect ownership, dependencies and current availability.",
      "Select a feature and review impact before changing it.",
      "Validate configuration and permission constraints.",
      "Apply supported availability/configuration changes.",
      "Show the effective feature state and affected experience areas."
    ]
  },
  "page-navigation-management": {
    "title": "Admin Page & Navigation Management",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Load the authoritative route/page catalogue.",
      "Inspect page ownership, access rules and navigation grouping.",
      "Propose page visibility/order/group changes.",
      "Validate route existence, role permissions and navigation consistency.",
      "Save only capabilities supported by the current navigation configuration backend.",
      "Clearly mark unsupported dynamic navigation controls as unavailable/planned, not as working toggles."
    ]
  },
  "plugin-integration": {
    "title": "Plugins & External Integrations",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Discover available integration/plugin definitions.",
      "Inspect provider, requested scopes and required permissions.",
      "Request user/Admin authorization and establish the connection.",
      "Verify connection and available actions.",
      "Assign permitted integration capabilities to relevant workflows.",
      "Revoke, disconnect or recover failed integrations; this workflow remains planned until runtime support is verified."
    ]
  },
  "workflow-automation": {
    "title": "Workflow Automation & Scheduled Operations",
    "owner": "MASTER_ADMIN",
    "steps": [
      "Define the automation goal and trigger type.",
      "Select eligible workflow steps and permitted actions.",
      "Configure schedule/event conditions and input mapping.",
      "Validate dependencies, permissions, duplicate execution and recovery policy.",
      "Enable the automation only after explicit authorization.",
      "Monitor runs, pause/disable, retry or recover; this workflow remains planned until the scheduler/runtime is verified."
    ]
  },
  "resource-collection": {
    "title": "Resource Collection Requests",
    "owner": "SHARED",
    "steps": [
      "Aether detects a required resource that cannot be resolved.",
      "Aether creates/reuses a request containing resource type, need, task reference and context.",
      "Contract exposes the request to Master Admin.",
      "Master Admin reviews and provisions/configures the resource using its own Admin screens.",
      "Admin marks the request Done or Cancel; keep lifecycle intentionally simple.",
      "Aether receives/reads the resulting request state and re-checks readiness before resuming; no invented verification workflow."
    ]
  },
  "self-improvement": {
    "title": "Aether Self-improvement & Evolution",
    "owner": "SHARED",
    "steps": [
      "Collect improvement signals from execution, feedback and evaluation.",
      "Identify a candidate improvement and its evidence.",
      "Define scope, expected benefit and possible impact.",
      "Prepare a proposal/patch for review.",
      "Route required governance/review to the appropriate Admin boundary.",
      "Keep deployment manual; record accepted, rejected, revised or deferred outcome."
    ]
  },
  "ai-evaluation": {
    "title": "AI Evaluation & Performance Review",
    "owner": "SHARED",
    "steps": [
      "Select the output, execution or ability to evaluate.",
      "Load applicable criteria and evidence.",
      "Evaluate accuracy, intent match, completeness, quality and presentation as applicable.",
      "Record findings, confidence and limitations.",
      "Provide actionable feedback to Aether learning and Admin monitoring contexts through their own views.",
      "Track evaluation status without treating a score as proof when evidence is absent."
    ]
  },
  "advanced-aether": {
    "title": "Advanced Aether Evolution",
    "owner": "SHARED",
    "steps": [
      "Receive an approved improvement candidate.",
      "Map affected workflows, abilities, contracts and dependencies.",
      "Prepare a versioned change scope and implementation plan.",
      "Review patch, tests and impact evidence.",
      "Obtain required manual authorization before release/deployment.",
      "Track rollout and rollback evidence; coordinated versioning/rollout remains partial until verified."
    ]
  },
  "execution-prompts-history": {
    "title": "Execution Prompts & History",
    "owner": "SHARED",
    "steps": [
      "Resolve the execution type and prompt context.",
      "Select or prepare an eligible prompt version.",
      "Apply prompt variables and validate required inputs.",
      "Execute through the owning workflow and capture the prompt/version reference.",
      "Persist/search execution history under the correct access rules.",
      "Inspect prior runs and reuse/edit prompts without overwriting immutable execution evidence."
    ]
  },
  "identity-access": {
    "title": "Identity, Roles & Workspace Access",
    "owner": "SHARED",
    "steps": [
      "Receive sign-in/session request.",
      "Authenticate identity using the configured auth mechanism.",
      "Resolve role, permissions and workspace access.",
      "Authorize the requested route/action at the appropriate boundary.",
      "Maintain/refresh/revoke session state as supported.",
      "Show access denied, expired session or recovery path without exposing protected data."
    ]
  },
  "storage-file-attachments": {
    "title": "Storage & Chat File Attachments",
    "owner": "SHARED",
    "steps": [
      "Receive a file from an authorized Chat/task entry point.",
      "Validate file type, size, count and security constraints.",
      "Store through the configured storage provider and obtain a durable reference.",
      "Expose authorized metadata/reference to the owning workflow.",
      "Retrieve, preview, download or delete according to permissions and supported capabilities.",
      "Handle upload, storage, retrieval and preview failures with clear recovery; do not expose filesystem secrets."
    ]
  },
  "knowledge-store": {
    "title": "Knowledge Store & Retrieval",
    "owner": "SHARED",
    "steps": [
      "Receive an eligible knowledge draft/source from Aether.",
      "Validate source provenance, ownership and retention eligibility.",
      "Normalize and store approved knowledge records.",
      "Index records for supported retrieval.",
      "Retrieve relevant records with provenance and access filtering.",
      "Return evidence-backed results or an explicit no-result/unsupported state; full indexed retrieval remains partial until verified."
    ]
  },
  "software-development": {
    "title": "Software & Development Capability Area",
    "owner": "SHARED",
    "steps": [
      "Receive a software task and resolve repository/scope constraints.",
      "Inspect relevant source and map affected files/dependencies.",
      "Prepare a bounded change plan and risk assessment.",
      "Implement changes in the authorized branch/workspace.",
      "Run relevant checks and review the resulting diff/evidence.",
      "Present the patch for human review; merge/deployment remain separately authorized and manual."
    ]
  }
};
