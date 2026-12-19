import { useMemo, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const PERSPECTIVES = [
  { id: "complete", title: "Complete View", subtitle: "All project workflows together.", marker: "01", description: "The complete project architecture: Aether AI, Master Admin, Developer implementation, and shared handoffs." },
  { id: "admin", title: "Master Admin", subtitle: "Project data, resources, and governance.", marker: "02", description: "Admin-owned workflows for maintaining project knowledge, configuring resources, monitoring operations, and governing protected changes." },
  { id: "developer", title: "Developer", subtitle: "Architecture, engineering, and integration.", marker: "03", description: "Technical implementation view across all workflows: UI, routes, services, data, integrations, validation, and recovery." },
  { id: "aether", title: "Aether AI", subtitle: "Understanding, planning, and task execution.", marker: "04", description: "Aether-owned workflows for understanding user intent, planning and executing tasks, using abilities, validating results, and learning." },
];

const parseWorkflows = (source) => source.trim().split("\n").map((line) => {
  const [name, id, journey] = line.split("|");
  return { name, id, journey: journey.split(" > ") };
});

const AETHER_WORKFLOWS = parseWorkflows(`
Core AI Assistant / Chat|chat-assistant|Chat Workspace > Message / Attachment Composer > Response & Artifact View > Message Actions / Retry > Conversation History
Task Intake & Understanding|task-intake|Task Request Preview > Intent & Constraints Review > Context / Attachment Review > Missing Information or Ready State > Continue to Analysis
AI Task Generation|task-generation|Generation Workspace > Context & Instructions > Generation Options > Candidate Task Tree Preview > Validate / Edit > Save Confirmation
Task Result Delivery|result-delivery|Result Overview > Deliverable Preview > Evidence & Limitations > Copy / Export / Follow-up > Delivery History
Task Dependencies & Execution Queue|task-dependencies-queue|Task Tree > Dependency Map > Readiness & Blockers > Queue Order Review > Queue Activity / Recovery
Task Analysis & Decomposition|task-analysis-decomposition|Analysis Overview > Goal & Acceptance Criteria > Proposed Steps > Dependency / Risk Review > Decomposition Result
Execution Planning|execution-planning|Plan Overview > Step & Ability Mapping > Resource / Constraint Review > Order Review > Plan Confirmation
Task Execution|task-execution|Execution Overview > Live Step Workbench > Step Detail / Output > Pause / Retry / Stop Controls > Execution Summary
Output Quality Gate|output-quality|Quality Review Overview > Requirement Checklist > Findings & Corrections > Pass / Limited / Fail Decision > Rework Handoff
Execution Evidence & Verification|execution-verification|Verification Overview > Evidence Collection > Claim-to-Evidence Map > Verification Findings > Verified / Partial / Unverified Result
Resource Discovery|resource-discovery|Required Capabilities > Resource Catalogue Search > Candidate Capability Detail > Compatibility Comparison > Discovery Summary
Resource Resolution & Readiness|resource-resolution|Readiness Overview > Assigned / Default Resource Review > Constraint Conflict Detail > Ready or Blocked Decision > Resource Request Handoff
Aether Ability Routing|ability-routing|Ability Routing Overview > Task Step Capability Map > Eligible Ability Comparison > Dependency Check > Routing Plan
Optional AI Abilities|optional-abilities|Ability Suggestions > Ability Detail / Relevance > Input Context Preview > Run / Skip Decision > Ability Output Review
Execution Learning|execution-learning|Learning Inbox > Signal / Feedback Detail > Fact vs Assumption Review > Retention Eligibility > Learning Record / Deferred State
Knowledge Acquisition & Drafting|knowledge-acquisition|Knowledge Goal > Source Scope > Research / Extraction Workbench > Draft & Provenance Review > Submit / Revise
Idea Generation Ability|idea-generation|Idea Brief > Constraint & Audience Context > Idea Board > Compare / Group > Selected Ideas & Next Steps
Problem Solving Ability|problem-solving|Problem Brief > Facts & Unknowns > Root-Cause Map > Solution Comparison > Recommendation & Risks
Research Ability|research|Research Brief > Source Strategy > Research Workbench > Findings & Citation Review > Research Report / Gaps
Critical Thinking Ability|critical-thinking|Claim / Decision Brief > Fact & Assumption Split > Evidence / Logic Review > Counterargument Panel > Balanced Assessment
Goal Planning Ability|goal-planning|Goal Brief > Scope & Timeframe > Milestone Builder > Dependency / Resource Review > Plan Acceptance
Progress Tracking Ability|progress-tracking|Goal / Task Overview > Actual Progress Timeline > Planned vs Actual Comparison > Blocker Detail > Next Actions
Communication Ability|communication|Communication Brief > Recipient / Tone / Channel > Draft Editor > Clarity & Safety Review > Draft / Authorized Send Outcome
Tool Usage Ability|tool-usage|Tool Requirement > Eligible Tool Catalogue > Permission / Input Review > Tool Run Workbench > Output & Provenance Review
Content Creation Capability|content-creation|Creative Brief > References & Constraints > Content Structure > Creation Workbench > Quality / Format Review > Editable Deliverable
Professional Capabilities|professional-capabilities|Profession & Outcome Brief > Standards / Skills Context > Professional Workflow Plan > Deliverable Workbench > Domain Quality Review
Universal File Processing|file-processing|File Intake > Type / Safety / Limit Review > Operation Selection > Processing Workbench > Preview / Integrity Check > Artifact or Unsupported Result
`);

const ADMIN_WORKFLOWS = parseWorkflows(`
AI Provider & Model Lifecycle|provider-model-lifecycle|Provider / Model Overview > Provider Detail > Model Catalogue > Capability & Health Review > Activate / Deactivate Confirmation > Usage / Health Detail
Provider Setup & Integration|provider-setup|Setup Catalogue > Provider Setup Form > Secure Credential Entry > Connection Test > Save / Activation Review > Setup Health Detail
Human Activity & Classification Management|classification-management|Classification Workspace > Domain / Type Selector > Records Catalogue > Record Editor > Alias & Relationship Manager > Usage / Impact Detail
AI Profiles & Assistant Configuration|ai-profile-configuration|Profile Overview > Profile Detail > Behavior / Defaults Editor > Provider Compatibility Review > Save / Activation Confirmation > Effective Configuration
AI Operations & Usage Monitoring|ai-operations-monitoring|Operations Overview > Time / Scope Filters > Usage & Health Dashboard > Execution / Activity Drill-down > Anomaly Detail > Related Workflow
Approvals & Protected Change Governance|approval-governance|Approval Inbox > Request Detail > Scope / Risk / Evidence Review > Approve / Reject / Revise Decision > Decision History
Audit & Activity Recording|audit-activity|Audit Overview > Search / Filter > Event Detail > Actor / Target / Correlation Trace > Export / Retention Information
Admin Notifications|notifications|Notification Centre > Notification Detail > Related Request / Workflow > Read / Unread State > Delivery / Empty / Error State
Database Connectivity & Operations|database-operations|Database Health Overview > Connection Detail > Permitted Schema / Operation Inspection > Risk Preview > Authorization Gate > Operation Outcome / Audit
Application Diagnostics|diagnostics|Diagnostics Overview > Scope / Time Selection > Diagnostic Signals > Error / Dependency Correlation > Troubleshooting Detail > Verification Outcome
System Monitoring & Recovery|system-monitoring|System Health Overview > Service Detail > Dependency Impact Map > Recovery Procedure Review > Authorized Action > Health Re-check
Security & Encryption Management|security-management|Security Overview > Control Detail > Impact / Prerequisite Review > Protected Configuration Editor > Authorization / Audit > Effective State
Admin System Configuration|admin-settings|Settings Categories > Setting Detail > Configuration Editor > Validation / Dependency Review > Save Confirmation > Effective State
Feature & Capability Management|feature-management|Capability Catalogue > Capability Detail > Dependency / Impact View > Supported Configuration > Change Confirmation > Effective Availability
Admin Page & Navigation Management|page-navigation-management|Page Catalogue > Page Detail > Ownership / Permission Review > Navigation Proposal > Route / Access Validation > Supported Save or Planned-State Explanation
Plugins & External Integrations|plugin-integration|Integration Catalogue > Integration Detail / Scopes > Authorization > Connection Test > Capability Assignment > Disconnect / Recovery
Workflow Automation & Scheduled Operations|workflow-automation|Automation Overview > Trigger & Goal Builder > Workflow Step Selector > Conditions / Permissions Review > Enable Confirmation > Run History / Pause / Recovery
`);

const SHARED_WORKFLOWS = parseWorkflows(`
Resource Collection Requests|resource-collection|Aether: Blocked Task > Request Summary > Waiting State > Readiness Re-check / Admin: Request Queue > Request Detail > Provision Resource > Done or Cancel > Request History
Aether Self-improvement & Evolution|self-improvement|Aether: Learning Signals > Improvement Candidate > Benefit / Risk Proposal > Proposal Status / Admin: Review Queue > Proposal Detail > Approve / Reject / Revise > Manual Deployment Governance
AI Evaluation & Performance Review|ai-evaluation|Aether: Evaluation Result / Feedback > Learning Signal Summary / Admin: Evaluation Dashboard > Evaluation Detail > Trend / Operational Context
Advanced Aether Evolution|advanced-aether|Aether: Approved Change Status > Capability Impact / Admin: Protected Change Review > Manual Release Authorization > Rollout / Rollback Review
Execution Prompts & History|execution-prompts-history|Aether: Task Execution Prompt Context > Run Detail / Result History / Admin: Authorized Prompt Governance > Shared History Review
Identity, Roles & Workspace Access|identity-access|Aether: Sign-in / Session > Aether Workspace Access > Access Denied / Expired Recovery / Admin: Admin Session > Workspace Authorization > Role / Permission Detail
Storage & Chat File Attachments|storage-file-attachments|Aether: Attachment Composer > Upload / Validation > File Preview / Reference > Use in Task / Admin: Authorized Storage Configuration > Operational Detail
Knowledge Store & Retrieval|knowledge-store|Aether: Knowledge Search > Context Preview > Source Detail / Provenance > Use in Task / Admin: Knowledge Governance > Catalogue Review
Software & Development Capability Area|software-development|Developer: Software Task Brief > Scope / Repository Constraints > Change Plan > Patch Review > Checks / Admin: Approval or Governance View when protected authority is required
`);

const GROUPS = [
  { id: "aether", title: "Aether AI Workflows", description: "User intent, task lifecycle, abilities, knowledge, and execution.", items: AETHER_WORKFLOWS },
  { id: "admin", title: "Master Admin Workflows", description: "Project knowledge, providers, resources, operations, and governance.", items: ADMIN_WORKFLOWS },
  { id: "shared", title: "Shared Workflows & Handoffs", description: "Contracts connecting Aether AI, Master Admin, and Developer.", items: SHARED_WORKFLOWS },
];

const getPerspectiveProcess = (workflow, perspective) => {
  if (perspective === "admin") return {
    title: "Master Admin execution process",
    steps: [
      `Open ${workflow.name} and identify its owner, purpose, trigger, and expected result.`,
      "Review the related project records, classifications, resources, permissions, and current configuration.",
      "Identify exactly what is missing, outdated, conflicting, or needs an authorized decision.",
      "Create or update only the relevant project data or configuration; preserve unrelated records.",
      "Validate required fields, relationships, access rules, and downstream impact.",
      "Approve or reject protected changes where required, then publish the authorized state and review its audit trail.",
    ],
    changes: [
      "Project knowledge, configuration, resource assignment, or approval state may change.",
      "The workflow's authorized inputs and availability to Aether or other project areas are updated.",
      "Related workflows may receive updated data or a handoff; unrelated data should remain unchanged.",
    ],
    result: "A governed and validated project state, or a clearly recorded pending / rejected decision.",
  };
  if (perspective === "developer") return {
    title: "Developer implementation process",
    steps: [
      `Inspect the existing ${workflow.name} page, route, components, and current behavior before editing.`,
      "Map the user journey, UI states, permissions, inputs, outputs, and acceptance criteria.",
      "Trace existing APIs, services, data relationships, integrations, and reusable components.",
      "Implement the smallest required frontend change; add or modify backend/data contracts only when the workflow genuinely requires it.",
      "Handle loading, empty, validation, permission-denied, failure, retry, and recovery states.",
      "Run relevant checks, verify the end-to-end path, and record evidence plus any remaining gaps.",
    ],
    changes: [
      "Application code and user-visible workflow behavior may change.",
      "Existing API or data behavior changes only when explicitly required and verified.",
      "Other workflows may be affected through shared components or contracts; identify and test those dependencies.",
    ],
    result: "A working, integrated, testable workflow with documented implementation evidence and known limitations.",
  };
  return {
    title: "Aether AI execution process",
    steps: [
      `Receive the trigger or request for ${workflow.name}; identify the user's intent, desired outcome, and constraints.`,
      "Collect the required context, files, classifications, history, and permitted instructions.",
      ...workflow.journey.map((stage, index) => `Stage ${index + 1}: ${stage}.`),
      "Check required abilities, providers, tools, permissions, and resource readiness before using them.",
      "If a required resource or authorization is missing, stop the dependent action and create the appropriate Admin handoff instead of silently substituting.",
      "Validate the result against the request, capture evidence and limitations, then deliver the result and next-step status.",
    ],
    changes: [
      "The current task's execution state may move through ready, running, blocked, completed, or failed.",
      "Task outputs, artifacts, verification evidence, and handoff records may be produced.",
      "Learning or reusable knowledge is proposed only when eligible; it must not silently change protected system configuration.",
    ],
    result: "A verified result, a partial result with limitations, or an explicit blocked / Admin handoff state.",
  };
};

const PERSPECTIVE_DETAILS = [
  { id: "admin", title: "Master Admin", color: "blue" },
  { id: "developer", title: "Developer", color: "emerald" },
  { id: "aether", title: "Aether AI", color: "violet" },
];

const DEVELOPER_STEPS = [
  "Workflow brief: purpose, owner, trigger, inputs, and outcomes",
  "UI and route map: entry points, screens, navigation, and permission gates",
  "Frontend map: pages, components, state, and UI states",
  "Backend map: routes, services, repositories, and adapters (where present)",
  "Data map: existing records, relationships, ownership, and lifecycle",
  "Integration map: contracts, providers, tools, events, and dependencies",
  "Validation map: acceptance criteria, tests, and evidence",
  "Gap and risk review: existing, partial, missing, unverified, or not applicable",
];

const PIPELINE = [
  "User Request", "Chat & Intake", "Understanding", "Analysis & Decomposition",
  "Dependency Queue", "Execution Planning", "Ability Routing", "Resource Discovery",
  "Resource Readiness", "Execution", "Quality Gate", "Evidence Verification", "Result Delivery",
];


const NETWORK_EDGES = [
  ["chat-assistant", "task-intake", "H01"],
  ["task-intake", "task-analysis-decomposition", "H02"],
  ["task-analysis-decomposition", "execution-planning", "H03"],
  ["execution-planning", "resource-discovery", "H04"],
  ["resource-resolution", "resource-collection", "H05"],
  ["resource-collection", "resource-resolution", "H06"],
  ["classification-management", "task-intake", "H07"],
  ["provider-model-lifecycle", "resource-discovery", "H08"],
  ["task-execution", "output-quality", "H09"],
  ["output-quality", "execution-verification", "H10"],
  ["execution-verification", "result-delivery", "H11"],
  ["execution-learning", "self-improvement", "H12"],
  ["ai-evaluation", "self-improvement", "H12"],
  ["self-improvement", "approval-governance", "H13"],
  ["identity-access", "task-intake", "H14"],
  ["audit-activity", "approval-governance", "H15"],
  ["storage-file-attachments", "chat-assistant", "H16"],
  ["knowledge-acquisition", "research", "H17"],
  ["knowledge-store", "task-intake", "H17"],
  ["diagnostics", "task-execution", "H18"],
  ["task-dependencies-queue", "execution-planning", "D01"],
  ["execution-planning", "ability-routing", "D02"],
  ["ability-routing", "task-execution", "D03"],
  ["task-execution", "execution-learning", "D04"],
  ["provider-setup", "provider-model-lifecycle", "A01"],
  ["plugin-integration", "tool-usage", "A02"],
  ["system-monitoring", "diagnostics", "A03"],
  ["feature-management", "ai-profile-configuration", "A04"],
  ["admin-settings", "security-management", "A05"],
  ["software-development", "advanced-aether", "D05"],
];

const HANDOFFS = [
  "Chat → Task Intake → Analysis → Planning",
  "Planning → Resource Discovery → Resource Readiness",
  "Missing resource → Shared Request → Master Admin → Aether readiness re-check",
  "Admin classifications → permitted task context for Aether",
  "Provider setup & model lifecycle → capability availability for Aether",
  "Execution → Quality Gate → Verification → Result Delivery",
  "Learning & Evaluation → Evolution Proposal → Admin Review → Manual Deployment",
];

export default function WorkflowManagementPage() {
  const [selectedPerspective, setSelectedPerspective] = useState("complete");
  const [expandedWorkflows, setExpandedWorkflows] = useState(["chat-assistant"]);
  const [expandedGroups, setExpandedGroups] = useState(["aether", "admin", "shared"]);
  const [showPipeline, setShowPipeline] = useState(true);
  const [showHandoffs, setShowHandoffs] = useState(true);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("network");
  const [selectedNode, setSelectedNode] = useState("chat-assistant");
  const [completedSteps, setCompletedSteps] = useState({});
  const [progressExpanded, setProgressExpanded] = useState(["chat-assistant"]);
  const [activeImprovement, setActiveImprovement] = useState("dependencies");
  const [relationshipWorkflowId, setRelationshipWorkflowId] = useState("chat-assistant");

  const activePerspective = PERSPECTIVES.find((item) => item.id === selectedPerspective) ?? PERSPECTIVES[0];
  const visibleGroups = useMemo(() => {
    let groups = GROUPS;
    if (selectedPerspective === "aether") groups = GROUPS.filter((group) => group.id === "aether" || group.id === "shared");
    if (selectedPerspective === "admin") groups = GROUPS.filter((group) => group.id === "admin" || group.id === "shared");
    if (selectedPerspective === "developer") groups = GROUPS;
    const term = search.trim().toLowerCase();
    if (!term) return groups;
    return groups.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.name.toLowerCase().includes(term) || item.id.includes(term) || item.journey.join(" ").toLowerCase().includes(term)),
    })).filter((group) => group.items.length > 0);
  }, [selectedPerspective, search]);

  const totalVisible = visibleGroups.reduce((sum, group) => sum + group.items.length, 0);
  const toggleValue = (setter, values, value) => setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  return (
    <AdminPageContainer>
      <PageHeader title="Project Mapping & Relationships" description="Explore all project workflows, their micro-steps, ownership, and cross-workflow connections." />

      <section className="mt-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Select Perspective</h2>
            <p className="mt-1 text-sm text-muted-foreground">Each perspective shows its owned workflows and the shared handoffs it depends on.</p>
          </div>
          <span className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">4 perspectives · 53 workflows</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PERSPECTIVES.map((perspective) => {
            const isSelected = selectedPerspective === perspective.id;
            return (
              <button key={perspective.id} type="button" onClick={() => setSelectedPerspective(perspective.id)} aria-pressed={isSelected}
                className={["rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2", isSelected ? "border-emerald-600 bg-emerald-50/70 shadow-sm dark:bg-emerald-950/25" : "border-border bg-card hover:border-emerald-500/60 hover:bg-muted/40"].join(" ")}>
                <div className="flex items-center justify-between gap-3">
                  <span className={["text-xs font-semibold tracking-wider", isSelected ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"].join(" ")}>{perspective.marker}</span>
                  <span className={["flex h-5 w-5 items-center justify-center rounded-full border text-xs", isSelected ? "border-emerald-600 bg-emerald-600 text-white" : "border-border text-transparent"].join(" ")} aria-hidden="true">✓</span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-foreground">{perspective.title}</h3>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{perspective.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Active perspective</span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{activePerspective.title}</span>
            <span className="ml-auto text-xs text-muted-foreground">{totalVisible} workflows shown</span>
          </div>
          <p className="mt-3 text-sm leading-6 text-foreground">{activePerspective.description}</p>
        </div>
      </section>


      <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Architecture View</h2>
            <p className="mt-1 text-sm text-muted-foreground">Switch between the connected workflow network and the arranged workflow catalogue.</p>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
            <button type="button" onClick={() => setViewMode("network")} aria-pressed={viewMode === "network"} className={["rounded-md px-3 py-2 text-xs font-medium transition", viewMode === "network" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"].join(" ")}>Network View</button>
            <button type="button" onClick={() => setViewMode("list")} aria-pressed={viewMode === "list"} className={["rounded-md px-3 py-2 text-xs font-medium transition", viewMode === "list" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"].join(" ")}>Arranged View</button>
            <button type="button" onClick={() => setViewMode("progress")} aria-pressed={viewMode === "progress"} className={["rounded-md px-3 py-2 text-xs font-medium transition", viewMode === "progress" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"].join(" ")}>Progress View</button>
          </div>
        </div>

        {viewMode === "network" && (() => {
          const laneX = { aether: 190, shared: 570, admin: 950 };
          const laneWidth = 310;
          const rowGap = 62;
          const top = 92;
          const nodePositions = new Map();
          GROUPS.forEach((group) => group.items.forEach((item, index) => {
            nodePositions.set(item.id, { x: laneX[group.id], y: top + index * rowGap, group: group.id, item });
          }));
          const graphHeight = top + Math.max(...GROUPS.map((group) => group.items.length)) * rowGap + 40;
          const visibleIds = new Set(visibleGroups.flatMap((group) => group.items.map((item) => item.id)));
          const visibleEdges = NETWORK_EDGES.filter(([from, to]) => visibleIds.has(from) && visibleIds.has(to));
          const activeNode = [...GROUPS.flatMap((group) => group.items)].find((item) => item.id === selectedNode);
          const groupColors = { aether: "#0f9f6e", shared: "#64748b", admin: "#2563eb" };
          return (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
                <span className="text-xs font-medium text-muted-foreground">{visibleIds.size} workflow nodes</span>
                <span className="text-xs text-muted-foreground">{visibleEdges.length} mapped connections</span>
                <div className="ml-auto flex flex-wrap gap-3">
                  {GROUPS.map((group) => <span key={group.id} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: groupColors[group.id] }} />{group.title.replace(" Workflows", "").replace(" & Handoffs", "")}</span>)}
                </div>
              </div>
              <div className="max-h-[720px] overflow-auto bg-[radial-gradient(circle_at_1px_1px,hsl(var(--border))_1px,transparent_0)] [background-size:22px_22px]">
                <svg viewBox={`0 0 1140 ${graphHeight}`} className="block min-w-[900px] w-full" role="img" aria-label="Connected map of project workflows">
                  <defs>
                    <marker id="workflow-network-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#94a3b8" /></marker>
                  </defs>
                  {GROUPS.filter((group) => visibleGroups.some((visible) => visible.id === group.id)).map((group) => (
                    <g key={group.id}>
                      <rect x={laneX[group.id] - laneWidth / 2} y="18" width={laneWidth} height={graphHeight - 34} rx="16" fill="currentColor" opacity="0.025" />
                      <text x={laneX[group.id]} y="48" textAnchor="middle" fill="currentColor" fontSize="14" fontWeight="700">{group.title}</text>
                      <text x={laneX[group.id]} y="67" textAnchor="middle" fill="currentColor" opacity="0.55" fontSize="10">{group.items.length} workflows</text>
                    </g>
                  ))}
                  {visibleEdges.map(([from, to, label], index) => {
                    const a = nodePositions.get(from);
                    const b = nodePositions.get(to);
                    if (!a || !b) return null;
                    const startX = a.x + (b.x > a.x ? 145 : b.x < a.x ? -145 : 0);
                    const endX = b.x + (a.x > b.x ? 145 : a.x < b.x ? -145 : 0);
                    const bend = Math.max(28, Math.abs(endX - startX) * 0.38);
                    const control1 = startX + (endX >= startX ? bend : -bend);
                    const control2 = endX - (endX >= startX ? bend : -bend);
                    const path = `M ${startX} ${a.y} C ${control1} ${a.y}, ${control2} ${b.y}, ${endX} ${b.y}`;
                    return <g key={`${from}-${to}-${index}`}><path d={path} fill="none" stroke="#94a3b8" strokeWidth="1.5" opacity="0.68" markerEnd="url(#workflow-network-arrow)" /><text x={(startX + endX) / 2} y={(a.y + b.y) / 2 - 5} fill="currentColor" opacity="0.62" fontSize="9" textAnchor="middle">{label}</text></g>;
                  })}
                  {visibleGroups.flatMap((group) => group.items.map((item) => {
                    const point = nodePositions.get(item.id);
                    const selected = selectedNode === item.id;
                    return (
                      <g key={item.id} role="button" tabIndex="0" aria-label={item.name} onClick={() => setSelectedNode(item.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedNode(item.id); }} style={{ cursor: "pointer" }}>
                        <rect x={point.x - 145} y={point.y - 19} width="290" height="38" rx="9" fill={selected ? groupColors[group.id] : "hsl(var(--card))"} stroke={groupColors[group.id]} strokeWidth={selected ? 2.5 : 1.2} />
                        <text x={point.x} y={point.y + 4} textAnchor="middle" fontSize="10.5" fontWeight={selected ? "700" : "500"} fill={selected ? "#ffffff" : "currentColor"}>{item.name.length > 39 ? item.name.slice(0, 36) + "…" : item.name}</text>
                      </g>
                    );
                  }))}
                </svg>
              </div>
              <div className="border-t border-border bg-muted/20 p-4">
                {activeNode && visibleIds.has(activeNode.id) ? (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Selected workflow</p>
                      <h3 className="mt-1 text-sm font-semibold text-foreground">{activeNode.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{activeNode.id} · {activeNode.journey.length} micro-flow stages</p>
                      <p className="mt-2 text-xs leading-5 text-foreground">{activeNode.journey.join(" → ")}</p>
                    </div>
                    <button type="button" onClick={() => { setViewMode("list"); setExpandedWorkflows((current) => current.includes(activeNode.id) ? current : [...current, activeNode.id]); }} className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted">Open workflow details</button>
                  </div>
                ) : <p className="text-xs text-muted-foreground">Select a workflow node to inspect its micro-flow.</p>}
              </div>
            </div>
          );
        })()}
      </section>

      {viewMode === "progress" && <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Workflow Completion Progress</h2>
            <p className="mt-1 text-sm text-muted-foreground">Track every workflow and each micro-flow stage, filtered by the selected perspective.</p>
          </div>
          <label className="w-full sm:w-72">
            <span className="sr-only">Search workflows</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workflows or steps…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20" />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Visible workflows</p><p className="mt-1 text-2xl font-semibold text-foreground">{totalVisible}</p></div>
          <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Completed micro-steps</p><p className="mt-1 text-2xl font-semibold text-foreground">{visibleGroups.reduce((sum, group) => sum + group.items.reduce((n, item) => n + item.journey.filter((_, index) => completedSteps[item.id + ":" + index]).length, 0), 0)}</p></div>
          <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">Total micro-steps</p><p className="mt-1 text-2xl font-semibold text-foreground">{visibleGroups.reduce((sum, group) => sum + group.items.reduce((n, item) => n + item.journey.length, 0), 0)}</p></div>
        </div>
        {visibleGroups.map((group) => (
          <div key={group.id} className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <div><h3 className="text-sm font-semibold text-foreground">{group.title}</h3><p className="mt-1 text-xs text-muted-foreground">{group.description}</p></div>
              <span className="text-xs text-muted-foreground">{group.items.length} workflows</span>
            </div>
            <div className="space-y-2 p-3 sm:p-4">
              {group.items.map((workflow) => {
                const done = workflow.journey.filter((_, index) => completedSteps[workflow.id + ":" + index]).length;
                const percent = Math.round((done / workflow.journey.length) * 100);
                const isOpen = progressExpanded.includes(workflow.id);
                return (
                  <article key={workflow.id} className="rounded-lg border border-border">
                    <button type="button" onClick={() => toggleValue(setProgressExpanded, progressExpanded, workflow.id)} aria-expanded={isOpen} className="w-full p-3 text-left hover:bg-muted/30">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">{workflow.name}</span>
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{done}/{workflow.journey.length} · {percent}%</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: percent + "%" }} /></div>
                      <div className="mt-2 flex items-center justify-between gap-2"><span className="text-[11px] text-muted-foreground">{percent === 100 ? "All stages completed" : done === 0 ? "Not started" : "In progress"}</span><span className="text-xs text-muted-foreground">{isOpen ? "Hide stages −" : "Show stages +"}</span></div>
                    </button>
                    {isOpen && <ol className="space-y-2 border-t border-border bg-muted/20 p-3">
                      {workflow.journey.map((step, index) => {
                        const key = workflow.id + ":" + index;
                        return <li key={key} className="flex items-start gap-3 rounded-md bg-background p-2.5">
                          <input type="checkbox" checked={Boolean(completedSteps[key])} onChange={(event) => setCompletedSteps((current) => ({ ...current, [key]: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                          <span className={["text-xs leading-5", completedSteps[key] ? "text-muted-foreground line-through" : "text-foreground"].join(" ")}>{String(index + 1).padStart(2, "0")} · {step}</span>
                        </li>;
                      })}
                    </ol>}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
        {visibleGroups.length === 0 && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No workflows match this search.</div>}
        <p className="text-xs leading-5 text-muted-foreground">Progress view is currently a frontend-only planning tracker. Checkmarks are temporary in-page state and reset on refresh; they do not represent verified implementation or persist to the database.</p>
      </section>}

      {viewMode === "list" && <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Project Workflow Architecture</h2>
            <p className="mt-1 text-sm text-muted-foreground">Project → Perspective → Workflow Group → Workflow → Micro-flow → Handoff</p>
          </div>
          <label className="w-full sm:w-72">
            <span className="sr-only">Search workflows</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workflows or steps…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20" />
          </label>
        </div>

        {selectedPerspective === "complete" && (
          <div className="rounded-xl border border-border bg-card p-4">
            <button type="button" onClick={() => setShowPipeline(!showPipeline)} aria-expanded={showPipeline} className="flex w-full items-center justify-between text-left">
              <div><h3 className="text-sm font-semibold text-foreground">End-to-End Project Pipeline</h3><p className="mt-1 text-xs text-muted-foreground">The main Aether task journey from request to verified result.</p></div>
              <span className="text-sm text-muted-foreground">{showPipeline ? "−" : "+"}</span>
            </button>
            {showPipeline && <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE.map((step, index) => <li key={step} className="flex items-center gap-3 rounded-lg bg-muted/40 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{String(index + 1).padStart(2, "0")}</span>
                <span className="text-xs font-medium text-foreground">{step}</span>
              </li>)}
            </ol>}
          </div>
        )}

        {visibleGroups.map((group, groupIndex) => {
          const isGroupOpen = search.trim() || expandedGroups.includes(group.id);
          return (
            <div key={group.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <button type="button" onClick={() => toggleValue(setExpandedGroups, expandedGroups, group.id)} aria-expanded={Boolean(isGroupOpen)} className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/30">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-muted-foreground">0{groupIndex + 1}</span>
                  <div><h3 className="text-sm font-semibold text-foreground">{group.title}</h3><p className="mt-1 text-xs text-muted-foreground">{group.description}</p></div>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{group.items.length} workflows</span>
              </button>
              {isGroupOpen && <div className="space-y-2 border-t border-border p-3 sm:p-4">
                {group.items.map((workflow, workflowIndex) => {
                  const isWorkflowOpen = expandedWorkflows.includes(workflow.id);
                  return (
                    <article key={workflow.id} className="rounded-lg border border-border">
                      <button type="button" onClick={() => toggleValue(setExpandedWorkflows, expandedWorkflows, workflow.id)} aria-expanded={isWorkflowOpen} className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/30">
                        <span className="w-7 shrink-0 text-[11px] font-semibold tabular-nums text-muted-foreground">{String(workflowIndex + 1).padStart(2, "0")}</span>
                        <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-foreground">{workflow.name}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{workflow.id}</span></span>
                        <span className="text-muted-foreground">{isWorkflowOpen ? "−" : "+"}</span>
                      </button>
                      {isWorkflowOpen && <div className="border-t border-border bg-muted/20 p-3 sm:p-4">
                        <div className="mb-4 space-y-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">How to perform this workflow</p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">Step-by-step process and the resulting project changes, shown for the selected perspective.</p>
                          </div>
                          <div className={selectedPerspective === "complete" ? "grid grid-cols-1 gap-3 xl:grid-cols-3" : "grid grid-cols-1 gap-3"}>
                            {PERSPECTIVE_DETAILS.filter((item) => selectedPerspective === "complete" || selectedPerspective === item.id).map((perspective) => {
                              const detail = getPerspectiveProcess(workflow, perspective.id);
                              const borderTone = perspective.id === "admin" ? "border-blue-500/30" : perspective.id === "developer" ? "border-emerald-500/30" : "border-violet-500/30";
                              return (
                                <section key={perspective.id} className={["rounded-lg border bg-background p-3", borderTone].join(" ")}>
                                  <h4 className="text-sm font-semibold text-foreground">{perspective.title}</h4>
                                  <p className="mt-1 text-xs font-medium text-muted-foreground">{detail.title}</p>
                                  <p className="mt-4 text-xs font-semibold text-foreground">Process to perform</p>
                                  <ol className="mt-2 space-y-2">
                                    {detail.steps.map((step, index) => <li key={index} className="flex items-start gap-2">
                                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                                      <span className="text-xs leading-5 text-muted-foreground">{step}</span>
                                    </li>)}
                                  </ol>
                                  <div className="mt-4 rounded-md bg-muted/40 p-3">
                                    <p className="text-xs font-semibold text-foreground">What changes because of this?</p>
                                    <ul className="mt-2 space-y-2">
                                      {detail.changes.map((change, index) => <li key={index} className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><span className="mt-1 text-emerald-600">•</span><span>{change}</span></li>)}
                                    </ul>
                                  </div>
                                  <div className="mt-3 border-t border-border pt-3">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Expected outcome</p>
                                    <p className="mt-1 text-xs leading-5 text-foreground">{detail.result}</p>
                                  </div>
                                </section>
                              );
                            })}
                          </div>
                        </div>
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Workflow micro-flow</p>
                        <ol className="flex flex-col gap-2">
                          {workflow.journey.map((step, index) => <li key={step} className="flex items-start gap-3">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-600/40 bg-background text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">{String(index + 1).padStart(2, "0")}</span>
                            <span className="pt-1 text-xs leading-5 text-foreground">{step}</span>
                          </li>)}
                        </ol>
                        {selectedPerspective === "developer" && <div className="mt-4">
                          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Developer implementation checklist</p>
                          <ol className="grid grid-cols-1 gap-2 md:grid-cols-2">
                            {DEVELOPER_STEPS.map((step, index) => <li key={step} className="flex gap-2 rounded-md bg-background p-2.5"><span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{String(index + 1).padStart(2, "0")}</span><span className="text-xs leading-5 text-foreground">{step}</span></li>)}
                          </ol>
                        </div>}
                        <div className="mt-3 rounded-md border border-dashed border-border px-3 py-2 text-[11px] leading-5 text-muted-foreground">Connected workflow relationships are shown in the shared handoff map below. This is a design map; runtime status and implementation evidence are not assumed.</div>
                      </div>}
                    </article>
                  );
                })}
              </div>}
            </div>
          );
        })}
        {visibleGroups.length === 0 && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No workflows match this search.</div>}
      </section>}

      {viewMode === "list" && <section className="mt-7 rounded-xl border border-border bg-card p-4 sm:p-5">
        <button type="button" onClick={() => setShowHandoffs(!showHandoffs)} aria-expanded={showHandoffs} className="flex w-full items-center justify-between text-left">
          <div><h2 className="text-base font-semibold text-foreground">Cross-Workflow Connections & Handoffs</h2><p className="mt-1 text-xs text-muted-foreground">How ownership, context, and outcomes move between workflows.</p></div>
          <span className="text-sm text-muted-foreground">{showHandoffs ? "−" : "+"}</span>
        </button>
        {showHandoffs && <ol className="mt-4 space-y-2">
          {HANDOFFS.map((handoff, index) => <li key={handoff} className="flex items-start gap-3 rounded-lg bg-muted/40 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{String(index + 1).padStart(2, "0")}</span>
            <span className="pt-1 text-xs leading-5 text-foreground">{handoff}</span>
          </li>)}
        </ol>}
      </section>}


      {viewMode === "list" && <section className="mt-7 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Workflow Relationship & Execution Design</h2>
          <p className="mt-1 text-sm text-muted-foreground">Six connected design layers explain dependencies, ownership, information movement, exceptions, impact, and completion conditions.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Workflow design improvements">
          {[
            ["dependencies", "01 · Dependencies"],
            ["handoffs", "02 · Responsibilities"],
            ["io", "03 · Inputs & Outputs"],
            ["exceptions", "04 · Decisions & Exceptions"],
            ["impact", "05 · Relationship Impact"],
            ["validation", "06 · Completion Criteria"],
          ].map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={activeImprovement === id} onClick={() => setActiveImprovement(id)} className={["rounded-lg border px-3 py-2 text-xs font-medium transition", activeImprovement === id ? "border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-border bg-card text-muted-foreground hover:bg-muted/40"].join(" ")}>{label}</button>)}
        </div>
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="relationship-workflow">Selected workflow</label>
            <select id="relationship-workflow" value={relationshipWorkflowId} onChange={(event) => setRelationshipWorkflowId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
              {GROUPS.flatMap((group) => group.items.map((item) => <option key={item.id} value={item.id}>{group.title.replace(" Workflows", "").replace(" & Handoffs", "")} · {item.name}</option>))}
            </select>
          </div>
          {(() => {
            const allWorkflows = GROUPS.flatMap((group) => group.items.map((item) => ({ ...item, groupId: group.id, groupTitle: group.title })));
            const selectedWorkflow = allWorkflows.find((item) => item.id === relationshipWorkflowId) ?? allWorkflows[0];
            const incoming = NETWORK_EDGES.filter(([, to]) => to === selectedWorkflow.id).map(([from, , code]) => ({ workflow: allWorkflows.find((item) => item.id === from), code }));
            const outgoing = NETWORK_EDGES.filter(([from]) => from === selectedWorkflow.id).map(([, to, code]) => ({ workflow: allWorkflows.find((item) => item.id === to), code }));
            const related = [...incoming.map((item) => item.workflow), ...outgoing.map((item) => item.workflow)].filter(Boolean);
            const owner = selectedWorkflow.groupId === "aether" ? "Aether AI" : selectedWorkflow.groupId === "admin" ? "Master Admin" : "Shared ownership: Aether AI / Master Admin / Developer as applicable";
            const inputs = selectedWorkflow.groupId === "admin"
              ? ["Admin-authorized request or operational trigger", "Current project records, classifications, and configuration", "Permission scope, constraints, and relevant audit context"]
              : selectedWorkflow.groupId === "shared"
                ? ["Initiating workflow state and handoff payload", "Receiving perspective's permissions and required context", "Resource, approval, or integration readiness information"]
                : ["User request, task goal, and acceptance expectations", "Relevant conversation, files, classifications, and prior context", "Available abilities, assigned resources, and execution constraints"];
            const outputs = selectedWorkflow.groupId === "admin"
              ? ["Updated governed record, configuration, or decision state", "Availability / permission outcome for dependent workflows", "Audit evidence and any pending or rejected decision"]
              : selectedWorkflow.groupId === "shared"
                ? ["Accepted, rejected, pending, or completed handoff state", "Context and responsibility transferred to the receiving owner", "Re-check signal or resolution details for the initiating workflow"]
                : ["Task plan, execution result, or deliverable artifact", "Validation evidence, limitations, and task status", "Admin handoff when a required resource or authority is unavailable"];
            const scenarios = [
              { title: "Required input is missing", signal: "A mandatory field, file, context item, or linked record is unavailable.", action: "Pause the dependent step, identify the exact missing input, and route a request to its responsible owner.", recovery: "Resume from the blocked step after the input is supplied and validated." },
              { title: "Permission or approval is denied", signal: "The actor does not have the required role or protected-change approval.", action: "Do not bypass the control; preserve the current state and show the reason plus authorized next action.", recovery: "Request approval or an authorized actor; retry only after access is confirmed." },
              { title: "Resource or integration is unavailable", signal: "A required model, provider, utility, tool, setup, or external connection is not ready.", action: "Mark the dependent operation blocked and create the appropriate Admin resource handoff; do not silently substitute.", recovery: "Re-check readiness after Admin marks the request done, then continue." },
              { title: "Validation or execution fails", signal: "Output does not satisfy acceptance criteria, or an operation returns an error.", action: "Capture error context and evidence; classify as retryable, correctable, or terminal.", recovery: "Correct the cause, retry safely where permitted, or deliver a partial / failed result with limitations." },
              { title: "Downstream workflow is affected", signal: "A related workflow cannot continue because its prerequisite changed or failed.", action: "Identify affected connections, notify the receiving owner, and prevent stale state from being treated as ready.", recovery: "Revalidate the dependency and release the downstream workflow when its conditions pass." },
            ];
            const checks = [
              "The workflow trigger, owner, scope, and intended outcome are explicit.",
              "Required inputs are present, valid, and traceable to their source.",
              "Permissions, approvals, and resource readiness are satisfied.",
              "All defined workflow stages have a recorded outcome; skipped stages have a reason.",
              "Output meets the stated acceptance criteria and has supporting evidence.",
              "Downstream handoffs are accepted or clearly marked pending / blocked.",
              "Errors, limitations, and remaining actions are visible; no success is claimed without evidence.",
              "Protected configuration and unrelated records remain unchanged unless explicitly authorized.",
            ];
            return (
              <div>
                {activeImprovement === "dependencies" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Workflow Dependency Explorer</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Select any workflow above to inspect its mapped prerequisites and downstream dependants.</p></div>
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs font-semibold text-foreground">Prerequisites · flows into this workflow</p>{incoming.length ? <ul className="mt-3 space-y-2">{incoming.map(({ workflow, code }) => <li key={code} className="rounded-md bg-background p-2.5"><p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">{code} · prerequisite</p><p className="mt-1 text-xs font-medium text-foreground">{workflow?.name ?? "Unmapped workflow"}</p><p className="mt-1 text-[11px] text-muted-foreground">{workflow?.groupTitle}</p></li>)}</ul> : <p className="mt-3 text-xs text-muted-foreground">No incoming dependency is mapped for this workflow.</p>}</div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs font-semibold text-foreground">Downstream · workflows this can unlock</p>{outgoing.length ? <ul className="mt-3 space-y-2">{outgoing.map(({ workflow, code }) => <li key={code} className="rounded-md bg-background p-2.5"><p className="text-[10px] font-semibold text-blue-700 dark:text-blue-400">{code} · downstream</p><p className="mt-1 text-xs font-medium text-foreground">{workflow?.name ?? "Unmapped workflow"}</p><p className="mt-1 text-[11px] text-muted-foreground">{workflow?.groupTitle}</p></li>)}</ul> : <p className="mt-3 text-xs text-muted-foreground">No downstream dependency is mapped for this workflow.</p>}</div>
                  </div>
                  <p className="text-[11px] leading-5 text-muted-foreground">Dependency direction follows the curated NETWORK_EDGES map. An absent edge means “not currently mapped”, not proof that no dependency exists.</p>
                </div>}
                {activeImprovement === "handoffs" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Responsibility & Handoff Map</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Clarifies who owns the work, who receives it, and what the handoff should contain.</p></div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Primary owner</p><p className="mt-1 text-sm font-semibold text-foreground">{owner}</p><p className="mt-1 text-xs text-muted-foreground">{selectedWorkflow.groupTitle} · {selectedWorkflow.name}</p></div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {[{name:"Master Admin",role:"Owns project records, resource provisioning, permissions, approvals, and protected governance decisions.",handoff:"Receives missing-resource, access, configuration, or approval requests."},{name:"Developer",role:"Owns technical design and implementation, integration contracts, error handling, and verification evidence.",handoff:"Receives implementation gaps, defects, and required technical changes."},{name:"Aether AI",role:"Owns intent understanding, planning, permitted resource use, task execution, and result delivery.",handoff:"Receives authorized context and ready resources; sends blockers and outcomes to the responsible owner."}].map((item) => <div key={item.name} className="rounded-lg border border-border p-3"><p className="text-xs font-semibold text-foreground">{item.name}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{item.role}</p><p className="mt-3 border-t border-border pt-2 text-xs leading-5 text-foreground">{item.handoff}</p></div>)}
                  </div>
                  <div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Handoff contract</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Every handoff should carry: source workflow, target owner, reason, required action, relevant context / references, current status, and a return signal (done, cancelled, rejected, or blocked). The receiving owner acknowledges the handoff before the initiating workflow assumes it is resolved.</p></div>
                </div>}
                {activeImprovement === "io" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Workflow Input → Output Mapping</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">A first-pass contract based on the selected workflow's ownership and micro-flow. Exact field schemas remain to be verified against existing APIs and data.</p></div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-border p-3"><p className="text-xs font-semibold text-foreground">Inputs required</p><ol className="mt-3 space-y-2">{inputs.map((item,index)=><li key={item} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-emerald-700 dark:text-emerald-400">{String(index+1).padStart(2,"0")}</span>{item}</li>)}</ol></div>
                    <div className="rounded-lg border border-border p-3"><p className="text-xs font-semibold text-foreground">Outputs produced</p><ol className="mt-3 space-y-2">{outputs.map((item,index)=><li key={item} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="font-semibold text-blue-700 dark:text-blue-400">{String(index+1).padStart(2,"0")}</span>{item}</li>)}</ol></div>
                  </div>
                  <div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Information flow</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Source context → input validation → workflow micro-flow → output generation → quality / permission checks → receiving workflow or user. Each output should identify its source, owner, and status.</p></div>
                </div>}
                {activeImprovement === "exceptions" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Decision & Exception Flows</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Defined fallback paths prevent silent failures, unauthorized actions, and false completion claims.</p></div>
                  <div className="space-y-3">{scenarios.map((item,index)=><article key={item.title} className="rounded-lg border border-border p-3"><div className="flex items-start gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{String(index+1).padStart(2,"0")}</span><div className="min-w-0 flex-1"><h4 className="text-xs font-semibold text-foreground">{item.title}</h4><p className="mt-2 text-xs leading-5 text-muted-foreground"><strong>Signal:</strong> {item.signal}</p><p className="mt-1 text-xs leading-5 text-muted-foreground"><strong>Action:</strong> {item.action}</p><p className="mt-1 text-xs leading-5 text-muted-foreground"><strong>Recovery:</strong> {item.recovery}</p></div></div></article>)}</div>
                </div>}
                {activeImprovement === "impact" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Cross-Workflow Relationship & Impact Explorer</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Shows which mapped workflows may need review when the selected workflow changes.</p></div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-xs font-semibold text-foreground">Change origin</p><p className="mt-1 text-sm text-foreground">{selectedWorkflow.name}</p><p className="mt-1 text-[11px] text-muted-foreground">Owner: {owner}</p></div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2"><div><p className="mb-2 text-xs font-semibold text-foreground">Potentially affected workflows</p>{related.length ? <ul className="space-y-2">{related.map((item) => <li key={item.id} className="rounded-md border border-border p-2.5"><p className="text-xs font-medium text-foreground">{item.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{item.groupTitle}</p></li>)}</ul> : <p className="text-xs text-muted-foreground">No mapped relationships found.</p>}</div><div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Impact review sequence</p><ol className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground"><li>1. Identify the changed input, output, permission, or resource.</li><li>2. Trace incoming and outgoing mapped relationships.</li><li>3. Check receiving workflow contracts and readiness.</li><li>4. Notify owners and revalidate affected handoffs.</li><li>5. Record unaffected areas and any unresolved impact.</li></ol></div></div>
                  <p className="text-[11px] leading-5 text-muted-foreground">This is a design-time impact trace based on currently mapped edges, not a live dependency scanner or proof of runtime coupling.</p>
                </div>}
                {activeImprovement === "validation" && <div className="space-y-4">
                  <div><h3 className="text-sm font-semibold text-foreground">Completion & Validation Criteria</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">A workflow is complete only when its outcome is supported by evidence, not merely because its steps were viewed or checked.</p></div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">{checks.map((item,index)=><div key={item} className="flex items-start gap-2 rounded-lg border border-border p-3"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{index+1}</span><p className="text-xs leading-5 text-foreground">{item}</p></div>)}</div>
                  <div className="rounded-lg bg-muted/30 p-3"><p className="text-xs font-semibold text-foreground">Completion states</p><div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"><div><p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Completed</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">All required criteria pass and evidence is available.</p></div><div><p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Partial / Blocked</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Some work is done, but a dependency or criterion remains unresolved.</p></div><div><p className="text-xs font-semibold text-red-700 dark:text-red-400">Failed</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">A required operation failed or a criterion cannot be met; reason and recovery path are recorded.</p></div></div></div>
                </div>}
              </div>
            );
          })()}
        </div>
        <p className="text-[11px] leading-5 text-muted-foreground">All six layers are planning/design views. They do not execute workflows, change project records, persist progress, or verify live API / database behavior. Dependency links and input/output contracts must be confirmed during implementation.</p>
      </section>}

      {viewMode === "list" && <p className="mt-4 text-xs leading-5 text-muted-foreground">Design-only architecture map. Workflow ownership, screen journeys, and handoffs are documented proposals; actual routes, APIs, database behavior, and live execution status must be verified separately before implementation.</p>}
    </AdminPageContainer>
  );
}
