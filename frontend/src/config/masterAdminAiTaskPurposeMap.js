/**
 * Master Admin task-purpose → AI capability mapping.
 * Design-level architecture metadata only; it does not grant permissions or
 * claim that an AI action is implemented or enabled at runtime.
 */
const sharedGuardrails = [
  "AI may analyze, draft and recommend without changing protected system state.",
  "Execution requires an existing authorized API/service and the configured permission scope.",
  "Credential, identity, security, destructive and production-impacting changes remain protected.",
  "AI must report unavailable capability/resources honestly and must not simulate success.",
];

const mapping = (purpose, adminActions, aiMethods, capabilities, authority, outcome, extraGuardrails = []) => ({
  purpose,
  adminActions,
  aiMethods,
  capabilities,
  authority,
  outcome,
  guardrails: [...sharedGuardrails, ...extraGuardrails],
});

export const masterAdminAiTaskPurposeMap = Object.freeze({
  "provider-model-lifecycle": mapping(
    "Keep AI providers and models discoverable, configured, healthy and correctly routed.",
    ["Add or update provider metadata", "Discover/register supported models", "Validate provider/model compatibility", "Test connection and health", "Activate/deactivate and maintain routing", "Review usage and failures"],
    ["Research provider/model documentation", "Compare model capabilities, limits and cost", "Prepare configuration drafts", "Run authorized connection/health checks", "Recommend routing and fallback changes", "Summarize usage anomalies"],
    ["Research", "Capability comparison", "Configuration generation", "API/tool usage", "Health analysis", "Cost analysis"],
    "AI may research, compare and prepare drafts. Connection tests and registry reads require existing access. Credential changes, activation and routing changes require explicit Admin authorization.",
    ["Verified configuration state", "Model capability comparison", "Health evidence", "Auditable activation/routing decision"],
    ["Never expose or reproduce provider secrets.", "Never activate a model or change the main provider autonomously."]
  ),
  "provider-setup": mapping(
    "Establish and maintain secure, working provider integrations.",
    ["Collect required setup fields", "Configure endpoint and non-secret metadata", "Securely enter credentials", "Test connectivity", "Save or repair integration setup"],
    ["Explain required fields", "Validate configuration shape", "Generate setup instructions", "Diagnose connection errors", "Prepare a safe correction plan"],
    ["Documentation research", "Schema validation", "Diagnostics", "Secure API integration"],
    "AI can guide and validate non-secret fields. Secret entry, credential rotation and saving protected setup require Admin action or a specifically authorized secure flow.",
    ["Validated setup draft", "Connection test result", "Clear ready/invalid/disconnected state"],
    ["Never request credentials in ordinary chat or display stored secrets."]
  ),
  "classification-management": mapping(
    "Maintain consistent management classifications and relationships used across tasks and workflows.",
    ["Create eligible classification records", "Edit permitted values", "Manage aliases", "Resolve duplicates", "Map relationships", "Review linked-record impact"],
    ["Suggest new classification values", "Normalize labels and aliases", "Detect likely duplicates", "Recommend relationships", "Explain downstream task impact", "Prepare bulk-change previews"],
    ["Text understanding", "Entity resolution", "Classification", "Relationship reasoning", "Impact analysis"],
    "AI may draft and recommend. Persisting records or changing relationships requires the existing API permission; protected linked records must follow current immutability rules.",
    ["Validated classification proposal", "Duplicate/conflict report", "Relationship impact preview"],
    ["Do not update/delete linked records when existing rules prohibit it."]
  ),
  "ai-profile-configuration": mapping(
    "Configure assistant profiles, behavior, defaults and constraints consistently.",
    ["Inspect profile settings", "Draft behavior instructions", "Configure allowed defaults", "Validate provider/model compatibility", "Save and activate eligible profile changes"],
    ["Analyze profile behavior", "Generate/refine prompt drafts", "Compare profile versions", "Detect conflicting settings", "Recommend compatible provider/model options", "Summarize expected behavior changes"],
    ["Prompt engineering", "Configuration reasoning", "Compatibility validation", "Output evaluation"],
    "AI may draft and evaluate. Saving or activating profiles requires authorized Admin action and a supported persistence path.",
    ["Profile draft", "Compatibility findings", "Before/after change summary"],
    ["Do not silently alter the active main assistant profile."]
  ),
  "ai-operations-monitoring": mapping(
    "Understand actual AI usage, reliability, latency, failures and cost.",
    ["Inspect usage telemetry", "Filter execution/activity records", "Investigate provider failures", "Review latency and cost", "Identify operational anomalies"],
    ["Summarize real telemetry", "Correlate errors and provider status", "Detect unusual usage patterns", "Explain likely causes with confidence", "Generate operational reports"],
    ["Data analysis", "Log analysis", "Anomaly detection", "Reporting"],
    "Read-only analysis by default. Any remediation or provider/routing change requires a separately authorized operation.",
    ["Evidence-linked operational summary", "Anomaly list", "Recommended investigation steps"],
    ["Never invent metrics when telemetry is missing."]
  ),
  "approval-governance": mapping(
    "Ensure protected changes are reviewed and decided by an authorized human.",
    ["Review approval requests", "Verify requester and scope", "Assess risk and impact", "Approve, reject or request revision", "Record decision and notify owner"],
    ["Summarize request context", "Check completeness", "Analyze risks and dependencies", "Compare proposal against policy", "Draft decision rationale", "Track pending evidence"],
    ["Policy reasoning", "Risk analysis", "Impact analysis", "Document summarization"],
    "AI may prepare the review and recommendation only. Final approval/rejection remains with an authorized human Admin.",
    ["Evidence-backed review brief", "Risk and impact summary", "Recorded human decision"],
    ["AI must never approve its own proposed protected change."]
  ),
  "audit-activity": mapping(
    "Maintain traceable, access-controlled records of administrative and system activity.",
    ["Search audit history", "Inspect actor/action/target details", "Review provider activation records", "Investigate unusual activity", "Check audit coverage"],
    ["Summarize audit trails", "Group related events", "Flag unusual sequences", "Explain change timelines", "Prepare compliance-oriented reports"],
    ["Log analysis", "Timeline reconstruction", "Anomaly detection", "Reporting"],
    "AI may analyze records it is authorized to read. Audit creation and retention remain controlled by the existing audit mechanism and policy.",
    ["Traceable activity summary", "Event timeline", "Potential anomaly report"],
    ["Never modify, erase or fabricate audit evidence."]
  ),
  "notifications": mapping(
    "Ensure Admin receives actionable notifications about requests and system events.",
    ["Review incoming notifications", "Prioritize actionable items", "Open related requests", "Manage supported read/unread state", "Investigate delivery issues"],
    ["Classify notification intent", "Summarize event context", "Group duplicates", "Recommend priority", "Draft concise notification text"],
    ["Event understanding", "Classification", "Summarization", "Notification drafting"],
    "AI may classify and summarize. Sending, changing recipients or altering notification state requires supported permission and explicit action.",
    ["Prioritized notification queue", "Clear summaries", "Linked source context"],
    ["Do not invent notifications or claim delivery without a real delivery result."]
  ),
  "database-operations": mapping(
    "Protect database availability and data integrity while enabling safe operations.",
    ["Inspect connection health", "Review permitted schema/health information", "Analyze errors", "Preview risky operations", "Coordinate authorized maintenance"],
    ["Explain database health signals", "Analyze query/error evidence", "Map dependencies", "Prepare non-destructive diagnostic queries", "Create maintenance plans and impact previews"],
    ["Database reasoning", "Diagnostics", "Dependency analysis", "Risk assessment"],
    "Read-only diagnostics may be AI-assisted where authorized. Migration, reset, deletion, data rewrite and production-impacting operations require explicit human approval and approved tooling.",
    ["Health diagnosis", "Impact preview", "Safe maintenance plan"],
    ["Never run migrations, resets or destructive operations autonomously."]
  ),
  "diagnostics": mapping(
    "Find the cause and affected scope of application/runtime problems.",
    ["Select diagnostic scope", "Collect available logs/signals", "Correlate affected modules", "Review troubleshooting options", "Track resolution evidence"],
    ["Cluster related errors", "Trace likely dependency paths", "Separate facts from hypotheses", "Suggest safe troubleshooting", "Prepare a reproducible incident summary"],
    ["Log analysis", "Root-cause reasoning", "Dependency mapping", "Technical documentation"],
    "AI may diagnose and recommend. Applying code/configuration fixes requires a separate authorized change workflow.",
    ["Evidence-linked diagnosis", "Affected workflow list", "Safe next-step plan"],
    ["Do not claim a problem is fixed until a real re-check confirms it."]
  ),
  "system-monitoring": mapping(
    "Maintain visibility into infrastructure and service health and coordinate safe recovery.",
    ["Inspect service health", "Identify degraded dependencies", "Review affected workflows", "Select recovery procedure", "Re-check service state"],
    ["Summarize live health signals", "Correlate dependent failures", "Prioritize incidents", "Recommend recovery sequence", "Compare before/after health"],
    ["Monitoring analysis", "Dependency reasoning", "Incident prioritization", "Recovery planning"],
    "Monitoring and recommendations can be automated within read permissions. Restart, failover, recovery and infrastructure changes require explicit authorization.",
    ["Current health summary", "Impact map", "Recovery recommendation and re-check evidence"],
    ["Never report recovery based only on an initiated action; require post-action health evidence."]
  ),
  "security-management": mapping(
    "Protect identities, secrets, encryption and privileged system controls.",
    ["Review security configuration", "Inspect access policies", "Assess encryption settings", "Review security findings", "Plan protected changes"],
    ["Explain security settings", "Identify policy inconsistencies", "Analyze risk and blast radius", "Generate hardening recommendations", "Prepare change/checklist drafts"],
    ["Security analysis", "Policy reasoning", "Configuration review", "Risk assessment"],
    "AI is advisory by default. Permission grants, encryption changes, secret rotation and security-control activation require authorized human approval.",
    ["Security review report", "Risk-ranked recommendations", "Protected change checklist"],
    ["Never reveal secrets, weaken controls or grant privileges autonomously."]
  ),
  "admin-settings": mapping(
    "Maintain valid and consistent system-wide Admin settings.",
    ["Inspect supported settings", "Explain setting scope", "Prepare value changes", "Validate dependencies", "Save eligible settings"],
    ["Explain configuration semantics", "Recommend values", "Detect invalid combinations", "Generate configuration drafts", "Summarize change impact"],
    ["Configuration reasoning", "Validation", "Documentation generation"],
    "AI may draft and validate. Persisting settings requires an authorized existing settings API and explicit Admin action for impactful changes.",
    ["Validated settings proposal", "Dependency warnings", "Effective-state confirmation"],
    ["Do not imply a setting is dynamic if the current backend does not support it."]
  ),
  "feature-management": mapping(
    "Control the availability and configuration of registered application features and capabilities.",
    ["Inspect feature catalogue", "Review ownership/dependencies", "Assess impact", "Change supported feature configuration", "Verify effective state"],
    ["Explain feature purpose", "Map dependencies", "Assess affected experiences", "Recommend enable/disable decisions", "Prepare rollout checklist"],
    ["Capability analysis", "Dependency mapping", "Impact assessment", "Evaluation"],
    "AI may analyze and recommend. Enabling/disabling features or changing exposure requires explicit Admin authorization and supported runtime controls.",
    ["Feature impact map", "Configuration proposal", "Verified effective state"],
    ["Do not present planned features as operationally available."]
  ),
  "page-navigation-management": mapping(
    "Keep Admin pages, routes, navigation grouping and access rules coherent.",
    ["Review registered routes", "Inspect page ownership", "Propose navigation grouping/order", "Validate permissions and route existence", "Apply supported navigation configuration"],
    ["Group related pages", "Detect orphaned routes", "Recommend labels and hierarchy", "Check route/permission consistency", "Generate navigation proposals"],
    ["Route analysis", "Information architecture", "Permission reasoning", "UX evaluation"],
    "AI may analyze and propose. Runtime navigation changes are only executable if the current navigation backend supports them; otherwise present a proposal only.",
    ["Navigation structure proposal", "Route coverage report", "Permission mismatch findings"],
    ["Never fake dynamic navigation controls when the backend lacks support."]
  ),
  "plugin-integration": mapping(
    "Discover, authorize and govern external integrations and their available actions.",
    ["Discover integrations", "Review requested scopes", "Authorize connections", "Verify available actions", "Assign permitted integration capabilities", "Disconnect or recover integrations"],
    ["Compare integration capabilities", "Explain permission scopes", "Map plugin actions to workflows", "Prepare connection guidance", "Diagnose connection failures"],
    ["Integration research", "Permission analysis", "Capability mapping", "Diagnostics"],
    "AI may research and prepare. Connecting accounts, granting scopes, invoking privileged actions and revoking integrations require explicit user/Admin authorization.",
    ["Integration capability map", "Permission review", "Verified connection/action inventory"],
    ["Never grant scopes or connect accounts without explicit authorization."]
  ),
  "workflow-automation": mapping(
    "Define and govern repeatable event-triggered or scheduled workflows safely.",
    ["Define automation goal", "Select eligible workflow steps", "Configure triggers and inputs", "Validate permissions and recovery", "Enable, pause or disable automation", "Review run history"],
    ["Convert process descriptions into workflow drafts", "Suggest triggers and conditions", "Map inputs/dependencies", "Detect loops and duplicate-run risks", "Generate test scenarios and recovery plans"],
    ["Workflow design", "Process decomposition", "Dependency analysis", "Risk analysis", "Test generation"],
    "AI may design and validate drafts. Enabling schedules, event triggers or autonomous execution requires a verified runtime and explicit Admin authorization.",
    ["Automation design", "Dependency map", "Test and recovery plan"],
    ["Do not claim scheduling/automation works until the runtime is verified."]
  ),
});

export const MASTER_ADMIN_AI_TASK_PURPOSE_VERSION = "0.1.0";
export const MASTER_ADMIN_AI_TASK_PURPOSE_SOURCE = "Code-managed design mapping; not runtime capability telemetry";
