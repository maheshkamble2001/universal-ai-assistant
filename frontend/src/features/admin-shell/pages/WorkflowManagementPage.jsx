import { useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Boxes, CheckCircle2, ClipboardCopy,
  GitBranch, Layers3, Network, Search, ShieldAlert, Workflow, LayoutDashboard,
  PanelsTopLeft, Route, Link2, Users2, Waypoints, AlertTriangle, ChevronRight,
} from "lucide-react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import {
  AETHER_PROJECT_MAP_SOURCE, AETHER_PROJECT_MAP_VERSION,
  aetherProjectEntities, aetherProjectEntityTypes, aetherProjectRelationships,
} from "../../../config/aetherProjectMap";
import { aetherWorkflowMicroFlows } from "../../../config/aetherWorkflowMicroFlows";
import { masterAdminAiTaskPurposeMap } from "../../../config/masterAdminAiTaskPurposeMap";
import { masterAdminAiDevelopmentTaskMap } from "../../../config/masterAdminAiDevelopmentTaskMap";

const experienceLabels = { AETHER_AI: "Aether AI", MASTER_ADMIN: "Master Admin", SHARED: "Shared capability" };
const typeLabels = { project: "Project", management: "Management", workflow: "Workflow", ai_system: "AI System", ability: "AI Ability", module: "Module", component: "Component", dependency: "Dependency", page: "UI Page", api: "API Endpoint", infrastructure: "Infrastructure" };
const typeStyles = {
  project: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  management: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
  workflow: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  ai_system: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
  ability: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  module: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
  component: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  dependency: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  infrastructure: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  page: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  api: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
};
const views = [
  { id: "architecture", label: "Architecture Pipeline", icon: PanelsTopLeft, hint: "Understand the complete end-to-end system" },
];

const getConnectedWorkflowOwners = (entity) => {
  if (entity.owner) return [entity.owner];
  const owners = new Set();
  for (const edge of aetherProjectRelationships) {
    const otherId = edge.from === entity.id ? edge.to : edge.to === entity.id ? edge.from : null;
    if (!otherId) continue;
    const related = aetherProjectEntities.find((item) => item.id === otherId);
    if (related?.type === "workflow" && related.owner) owners.add(related.owner);
  }
  return [...owners];
};

function Metric({ icon: Icon, label, value, note }) {
  return <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
    <div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-muted-foreground">{label}</span><span className="rounded-xl bg-muted p-2 text-muted-foreground"><Icon className="h-4 w-4" /></span></div>
    <p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{value}</p>
    {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
  </div>;
}
function TypeTag({ type }) {
  return <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${typeStyles[type] || "bg-muted text-muted-foreground"}`}>{typeLabels[type] || type}</span>;
}
function EntityButton({ entity, selected, onClick, compact = false }) {
  const owners = getConnectedWorkflowOwners(entity);
  return <button type="button" onClick={onClick} className={`w-full rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${selected ? "border-emerald-500/60 bg-emerald-500/5 shadow-sm" : "border-border bg-card hover:border-emerald-500/40 hover:bg-muted/40"}`}>
    <div className="flex items-start justify-between gap-2"><span className="min-w-0 text-sm font-semibold text-foreground">{entity.name}</span><TypeTag type={entity.type} /></div>
    {!compact && <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{entity.summary}</p>}
    <div className="mt-2 flex flex-wrap items-center gap-1.5"><span className="text-[10px] text-muted-foreground">{entity.area}</span>{owners.map((owner) => <span key={owner} className="rounded-full bg-muted px-2 py-0.5 text-[9px] font-medium text-muted-foreground">{experienceLabels[owner] || owner}</span>)}</div>
  </button>;
}

export default function WorkflowManagementPage() {
  const [view] = useState("architecture");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("ALL");
  const [experience, setExperience] = useState("ALL");
  const [selectedId, setSelectedId] = useState("project:aether");
  const [proposal, setProposal] = useState("");
  const [reason, setReason] = useState("");
  const [copied, setCopied] = useState(false);
  const [architectureOwner, setArchitectureOwner] = useState("ALL");
  const [architectureArea, setArchitectureArea] = useState("ALL");
  const [expandedWorkflowId, setExpandedWorkflowId] = useState(null);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return aetherProjectEntities.filter((entity) => {
      if (type !== "ALL" && entity.type !== type) return false;
      if (experience !== "ALL" && !getConnectedWorkflowOwners(entity).includes(experience)) return false;
      return !query || [entity.name, entity.area, entity.summary, entity.id].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [search, type, experience]);

  const selected = aetherProjectEntities.find((item) => item.id === selectedId) || aetherProjectEntities[0];
  const related = useMemo(() => aetherProjectRelationships.filter((edge) => edge.from === selected?.id || edge.to === selected?.id).map((edge) => ({
    edge, entity: aetherProjectEntities.find((item) => item.id === (edge.from === selected.id ? edge.to : edge.from)),
    outgoing: edge.from === selected.id,
  })).filter((item) => item.entity), [selected]);

  const impactAnalysis = useMemo(() => {
    if (!selected) return [];
    const edges = aetherProjectRelationships.filter((edge) => ["depends_on", "uses", "implements", "exposes", "calls", "connects_to"].includes(edge.type));
    const queue = [{ id: selected.id, depth: 0, path: [] }];
    const visited = new Set([selected.id]);
    const results = [];
    while (queue.length) {
      const current = queue.shift();
      for (const edge of edges) {
        let nextId = null;
        if (edge.type === "depends_on" || edge.type === "uses") { if (edge.to === current.id) nextId = edge.from; }
        else if (edge.type === "connects_to") { if (edge.from === current.id) nextId = edge.to; else if (edge.to === current.id) nextId = edge.from; }
        else if (edge.from === current.id) nextId = edge.to;
        if (!nextId || visited.has(nextId)) continue;
        visited.add(nextId);
        const path = [...current.path, edge.type];
        const entity = aetherProjectEntities.find((item) => item.id === nextId);
        if (entity) results.push({ entity, depth: current.depth + 1, path });
        queue.push({ id: nextId, depth: current.depth + 1, path });
      }
    }
    return results;
  }, [selected]);

  const workflows = aetherProjectEntities.filter((item) => item.type === "workflow");
  const architectureAreas = [...new Set(workflows.map((item) => item.area))].sort();
  const architectureEntities = useMemo(() => {
    const selectedFlows = workflows.filter((flow) =>
      (architectureOwner === "ALL" || flow.owner === architectureOwner) &&
      (architectureArea === "ALL" || flow.area === architectureArea)
    );
    const selectedFlowIds = new Set(selectedFlows.map((flow) => flow.id));
    const included = new Set(["project:aether", ...selectedFlowIds]);
    for (const edge of aetherProjectRelationships) {
      if (selectedFlowIds.has(edge.from) || selectedFlowIds.has(edge.to)) {
        included.add(edge.from);
        included.add(edge.to);
      }
    }
    return aetherProjectEntities.filter((entity) =>
      included.has(entity.id) &&
      visible.some((candidate) => candidate.id === entity.id)
    );
  }, [architectureOwner, architectureArea, visible, workflows]);
  const expandedWorkflow = expandedWorkflowId
    ? aetherProjectEntities.find((item) => item.id === expandedWorkflowId && item.type === "workflow")
    : null;
  const expandedMicroFlow = expandedWorkflow
    ? aetherWorkflowMicroFlows[expandedWorkflow.id.split(":").pop()] || null
    : null;
  const expandedAdminAiMapping = expandedWorkflow?.owner === "MASTER_ADMIN"
    ? masterAdminAiTaskPurposeMap[expandedWorkflow.id.split(":").pop()] || null
    : null;
  const expandedDevelopmentTasks = expandedWorkflow?.owner === "MASTER_ADMIN"
    ? masterAdminAiDevelopmentTaskMap[expandedWorkflow.id.split(":").pop()] || []
    : [];
  const selectArchitectureEntity = (id) => {
    setSelectedId(id);
    const entity = aetherProjectEntities.find((item) => item.id === id);
    setExpandedWorkflowId(entity?.type === "workflow" ? id : null);
  };
  const count = (kind) => aetherProjectEntities.filter((item) => item.type === kind).length;
  const countOwned = (owner) => workflows.filter((item) => item.owner === owner).length;
  const audit = (() => {
    const isolated = aetherProjectEntities.filter((entity) => !aetherProjectRelationships.some((edge) => edge.from === entity.id || edge.to === entity.id));
    const missingComponents = workflows.filter((flow) => {
      const implementsLink = aetherProjectRelationships.some((edge) => edge.to === flow.id && edge.type === "implements");
      const usesComponent = aetherProjectRelationships.some((edge) => edge.from === flow.id && edge.type === "uses" && aetherProjectEntities.some((entity) => entity.id === edge.to && entity.type === "component"));
      return !implementsLink && !usesComponent;
    });
    const missingEntrypoints = workflows.filter((flow) => !aetherProjectRelationships.some((edge) => edge.from === flow.id && ["exposes", "calls"].includes(edge.type)));
    const broken = aetherProjectRelationships.filter((edge) => !aetherProjectEntities.some((entity) => entity.id === edge.from) || !aetherProjectEntities.some((entity) => entity.id === edge.to));
    return { isolated, missingComponents, missingEntrypoints, broken };
  })();
  const proposalText = [
    "# Aether Project Change Proposal", "", `Target: ${selected?.name || "Unselected architecture item"}`,
    `Target ID: ${selected?.id || "N/A"}`, "", "## Proposed change", proposal.trim() || "(Describe the proposed change.)",
    "", "## Reason / expected outcome", reason.trim() || "(Add the reason and expected outcome.)", "",
    "## Direct relationships", ...related.map(({ entity, edge }) => `- ${entity.name} (${edge.type})`), "",
    "## Potentially impacted items", ...impactAnalysis.map(({ entity, depth, path }) => `- ${entity.name} (${depth === 1 ? "direct" : "indirect"}; ${path.join(" → ")})`), "",
    "## Safety", "- Review artifact only; nothing has been changed.", "- Implementation and deployment require explicit manual approval.",
  ].join("\n");
  const copyProposal = async () => {
    try { await navigator.clipboard.writeText(proposalText); setCopied(true); } catch { setCopied(false); }
  };
  const selectEntity = (id) => { setSelectedId(id); setView("relationships"); };

  return <AdminPageContainer>
    <PageHeader title="Aether Architecture Pipeline" description="One end-to-end map explaining how Aether, Master Admin, shared contracts, workflows, capabilities, interfaces and platform services fit together." />

    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b border-border bg-gradient-to-br from-emerald-500/10 via-card to-cyan-500/5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Project intelligence</span><span className="text-[10px] text-muted-foreground">Map v{AETHER_PROJECT_MAP_VERSION}</span></div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">One system. Clear ownership.<br className="hidden sm:block" /> Every pipeline connection.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Start from the Aether project, follow the pipeline through its functional areas, and inspect how each workflow connects to AI, UI, APIs, data and platform dependencies.</p>
        </div>
        <div className="flex max-w-sm items-start gap-3 rounded-xl border border-border bg-background/80 p-3"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /><div><p className="text-xs font-semibold text-foreground">Architecture registry only</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{AETHER_PROJECT_MAP_SOURCE}. No operational database records are read or modified.</p></div></div>
      </div>
      <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
        <Metric icon={Layers3} label="Management areas" value={count("management")} />
        <Metric icon={Workflow} label="Registered workflows" value={count("workflow")} />
        <Metric icon={Boxes} label="AI systems & abilities" value={count("ai_system") + count("ability")} />
        <Metric icon={GitBranch} label="Modules & components" value={count("module") + count("component")} />
      </div>
    </div>

     

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <main className="min-w-0 space-y-4">
        {false && view === "overview" && <>
          <section className="grid gap-3 md:grid-cols-3">
            {Object.entries(experienceLabels).map(([owner, label]) => <button key={owner} type="button" onClick={() => { setExperience(owner); setView("experiences"); }} className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-emerald-500/50 hover:bg-muted/30">
              <p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold text-foreground">{countOwned(owner)}</p><p className="mt-1 text-[11px] text-muted-foreground">Owned workflows</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">Explore mapping <ChevronRight className="h-3.5 w-3.5" /></span>
            </button>)}
          </section>
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-foreground">Explore the project</h3><p className="mt-1 text-xs text-muted-foreground">Choose a view based on what you want to understand.</p></div><Network className="h-5 w-5 text-emerald-600" /></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">{views.slice(1).map(({ id, label, icon: Icon, hint }) => <button key={id} type="button" onClick={() => setView(id)} className="flex items-center gap-3 rounded-xl border border-border p-3 text-left transition hover:border-emerald-500/50 hover:bg-muted/40"><span className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-700 dark:text-emerald-300"><Icon className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">{label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span></span><ChevronRight className="h-4 w-4 text-muted-foreground" /></button>)}</div>
          </section>
          <section className="rounded-2xl border border-border bg-card p-4"><h3 className="text-sm font-semibold text-foreground">Recently useful starting points</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{aetherProjectEntities.filter((item) => item.type === "workflow").slice(0, 6).map((entity) => <EntityButton key={entity.id} entity={entity} selected={selectedId === entity.id} compact onClick={() => selectEntity(entity.id)} />)}</div></section>
        </>}

        {view === "architecture" && <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="border-b border-border p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="text-base font-semibold text-foreground">Interactive end-to-end architecture pipeline</h3><p className="mt-1 text-xs text-muted-foreground">Follow connected layers and inspect each node. Select an experience and functional area to keep the pipeline readable.</p></div>
              <span className="rounded-full bg-muted px-3 py-1 text-[10px] text-muted-foreground">{architectureEntities.length} entities in this view</span>
            </div>
            <div className="mt-4 rounded-2xl border border-border bg-muted/20 p-4">
              <div className="mb-3"><h4 className="text-sm font-semibold text-foreground">How to read the pipeline</h4><p className="mt-1 text-xs leading-5 text-muted-foreground">These six logical stages explain an individual workflow. They describe the design lifecycle; they do not claim every stage is already automated or running.</p></div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  ["01 · Entry","A user, event or connected workflow starts the journey. The entrypoint identifies where the request enters."],
                  ["02 · Understand & validate","Interpret intent, load permitted context, and validate required inputs, access and constraints."],
                  ["03 · Prepare & decide","Resolve dependencies, choose the permitted capability/resource path, and prepare the next action."],
                  ["04 · Perform","The owning workflow carries out the work through its UI, AI ability, API or platform service."],
                  ["05 · Check & record","Inspect the real outcome, capture evidence, and persist only the state that must be durable."],
                  ["06 · Exit & recover","Show success, partial completion, waiting, blocked, failure, retry or cancellation with a clear next step."],
                ].map(([label,description])=><div key={label} className="rounded-xl border border-border bg-card p-3"><p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{label}</p><p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">{description}</p></div>)}
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3"><p className="text-xs font-semibold text-foreground">Experience boundary & handoff</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground"><strong>Aether AI</strong> owns the user's task and assistant journey. <strong>Master Admin</strong> independently owns configuration, governance and resource provisioning. <strong>Shared</strong> nodes represent explicit contracts or handoffs only—not a merged screen or shared navigation. For example, a missing provider/model becomes a Resource Collection Request: Aether waits on its task; Admin provisions or configures the resource in its own workspace; Aether then re-checks readiness.</p></div>
            <div className="mt-4">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">1. Choose an experience boundary</p>
              <div className="flex flex-wrap gap-2">
                {[["ALL","Whole architecture"],["AETHER_AI","Aether AI"],["MASTER_ADMIN","Master Admin"],["SHARED","Shared contracts"]].map(([value,label]) => <button key={value} type="button" onClick={() => {setArchitectureOwner(value);setArchitectureArea("ALL");}} className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${architectureOwner===value?"border-emerald-600 bg-emerald-700 text-white":"border-border bg-background text-muted-foreground hover:border-emerald-500/50 hover:text-foreground"}`}>{label}</button>)}
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">2. Divide into smaller architecture parts</p><button type="button" onClick={() => setArchitectureArea("ALL")} className="text-[10px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300">Show all parts</button></div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                <button type="button" onClick={() => setArchitectureArea("ALL")} className={`rounded-xl border p-3 text-left transition ${architectureArea==="ALL"?"border-emerald-600 bg-emerald-500/5":"border-border hover:border-emerald-500/50"}`}>
                  <span className="block text-xs font-semibold text-foreground">All areas</span><span className="mt-1 block text-[10px] text-muted-foreground">{workflows.filter((flow)=>(architectureOwner==="ALL"||flow.owner===architectureOwner)).length} workflows</span>
                </button>
                {architectureAreas.filter((area) => architectureOwner==="ALL" || workflows.some((flow)=>flow.area===area&&flow.owner===architectureOwner)).map((area) => {
                  const areaFlows=workflows.filter((flow)=>flow.area===area&&(architectureOwner==="ALL"||flow.owner===architectureOwner));
                  return <button key={area} type="button" onClick={() => setArchitectureArea(area)} className={`rounded-xl border p-3 text-left transition ${architectureArea===area?"border-emerald-600 bg-emerald-500/5":"border-border hover:border-emerald-500/50"}`}>
                    <span className="block text-xs font-semibold text-foreground">{area}</span><span className="mt-1 block text-[10px] text-muted-foreground">{areaFlows.length} workflows · {areaFlows.length===1?"small part":"small parts"}</span>
                  </button>;
                })}
              </div>
            </div>
          </div>
          <ArchitectureGraph entities={architectureEntities} relationships={aetherProjectRelationships} selectedId={selectedId} onSelect={selectArchitectureEntity} expandedWorkflow={expandedWorkflow && expandedMicroFlow ? { ...expandedMicroFlow, name: expandedWorkflow.name } : null} expandedAdminAiMapping={expandedAdminAiMapping} expandedDevelopmentTasks={expandedDevelopmentTasks} onCloseExpanded={() => setExpandedWorkflowId(null)} />
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3"><span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Legend</span>{[["project","Project"],["management","Management"],["workflow","Workflow"],["ai_system","AI system"],["component","Component"],["api","API / page"]].map(([kind,label])=><span key={kind} className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className={`h-2.5 w-2.5 rounded-full ${graphDotStyles[kind]}`}/>{label}</span>)}</div>
        </section>}

        {view === "workflows" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div><h3 className="text-base font-semibold text-foreground">Workflow catalogue</h3><p className="mt-1 text-xs text-muted-foreground">End-to-end capabilities registered in the architecture map, with their entrypoints and component links.</p></div><div className="mt-4 space-y-2">{visible.filter((item) => item.type === "workflow").map((entity) => <EntityButton key={entity.id} entity={entity} selected={selectedId === entity.id} onClick={() => setSelectedId(entity.id)} />)}{!visible.some((item) => item.type === "workflow") && <EmptyState />}</div></section>}

        {view === "relationships" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div><h3 className="text-base font-semibold text-foreground">Relationship studio</h3><p className="mt-1 text-xs text-muted-foreground">Select an entity to inspect every registered incoming and outgoing relationship.</p></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{visible.map((entity) => <EntityButton key={entity.id} entity={entity} selected={selectedId === entity.id} compact onClick={() => setSelectedId(entity.id)} />)}</div></section>}

        {view === "experiences" && <section className="space-y-3"><div className="rounded-2xl border border-border bg-card p-4"><h3 className="text-base font-semibold text-foreground">Independent experience ownership</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Ownership shows who is responsible for a capability. Shared means a cross-boundary contract or capability—not a shared screen, navigation or merged journey.</p></div>{Object.entries(experienceLabels).map(([owner, label]) => <div key={owner} className="rounded-2xl border border-border bg-card p-4"><div className="mb-3 flex items-center justify-between gap-3"><div><h4 className="text-sm font-semibold text-foreground">{label}</h4><p className="text-xs text-muted-foreground">{owner === "SHARED" ? "Cross-experience contracts and capabilities" : "Independently owned workflows"}</p></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">{countOwned(owner)}</span></div><div className="grid gap-2 sm:grid-cols-2">{workflows.filter((item) => item.owner === owner).map((entity) => <EntityButton key={entity.id} entity={entity} selected={selectedId === entity.id} compact onClick={() => setSelectedId(entity.id)} />)}{!workflows.some((item) => item.owner === owner) && <p className="text-xs text-muted-foreground">No workflows explicitly assigned to this owner.</p>}</div></div>)}</section>}

        {view === "impact" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div><h3 className="text-base font-semibold text-foreground">Dependency impact analysis</h3><p className="mt-1 text-xs text-muted-foreground">Choose a starting entity to trace potential downstream architecture impact. Organizational “contains” links are excluded.</p></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{visible.map((entity) => <EntityButton key={entity.id} entity={entity} selected={selectedId === entity.id} compact onClick={() => setSelectedId(entity.id)} />)}</div><div className="mt-5 rounded-xl bg-muted/40 p-4"><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold text-foreground">Potential impact from {selected?.name}</h4><span className="text-xs text-muted-foreground">{impactAnalysis.length} items</span></div><div className="mt-3 space-y-2">{impactAnalysis.map(({ entity, depth, path }) => <EntityButton key={entity.id} entity={entity} compact selected={false} onClick={() => setSelectedId(entity.id)} />)}{!impactAnalysis.length && <p className="text-xs text-muted-foreground">No dependency-driven impact path is registered for this item.</p>}</div><p className="mt-3 text-[10px] leading-4 text-muted-foreground">Potential source-architecture impact only; this is not proof of runtime impact.</p></div></section>}

        {view === "audit" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-foreground">Architecture coverage audit</h3><p className="mt-1 text-xs text-muted-foreground">Static registry consistency checks—not a live source-code scanner.</p></div><Activity className="h-5 w-5 text-emerald-600" /></div><div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4"><AuditMetric label="Workflows" value={workflows.length} /><AuditMetric label="Missing component links" value={audit.missingComponents.length} /><AuditMetric label="Missing entrypoints" value={audit.missingEntrypoints.length} /><AuditMetric label="Isolated entities" value={audit.isolated.length} /></div><div className="mt-3 rounded-xl border border-border p-3"><p className="text-xs font-semibold text-foreground">Broken relationship endpoints</p><p className="mt-1 text-2xl font-semibold text-foreground">{audit.broken.length}</p></div>{[["Workflows without component links", audit.missingComponents], ["Workflows without entrypoint links", audit.missingEntrypoints], ["Isolated architecture items", audit.isolated]].map(([label, items]) => <div key={label} className="mt-4"><h4 className="mb-2 text-xs font-semibold text-foreground">{label}</h4>{items.length ? <div className="grid gap-2 sm:grid-cols-2">{items.map((entity) => <EntityButton key={entity.id} entity={entity} compact onClick={() => setSelectedId(entity.id)} selected={selectedId === entity.id} />)}</div> : <p className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" />No gaps detected.</p>}</div>)}{audit.broken.length > 0 && <p className="mt-4 flex items-center gap-2 text-xs text-rose-600"><AlertTriangle className="h-4 w-4" />Some relationships reference missing entity IDs.</p>}</section>}
      </main>

      <aside className="min-w-0 space-y-4">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-foreground">Entity inspector</h3><span className="text-[10px] text-muted-foreground">Selected</span></div>
          {selected && <><div className="mt-3"><TypeTag type={selected.type} /><h4 className="mt-2 break-words text-lg font-semibold text-foreground">{selected.name}</h4><p className="mt-1 text-xs leading-5 text-muted-foreground">{selected.summary}</p><p className="mt-2 break-all font-mono text-[9px] text-muted-foreground">{selected.id}</p></div>
            <div className="mt-4 space-y-3 border-t border-border pt-3"><div><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Area / status</p><p className="mt-1 text-xs text-foreground">{selected.area} · {selected.status}</p></div>{selected.owner && <div><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Owner</p><p className="mt-1 text-xs text-foreground">{experienceLabels[selected.owner] || selected.owner}</p></div>}{selected.entrypoints?.length > 0 && <Detail title="Entrypoints" values={selected.entrypoints} />}{selected.impacts?.length > 0 && <Detail title="Potential impact areas" values={selected.impacts} />}</div>
            <div className="mt-4 border-t border-border pt-3"><div className="mb-2 flex items-center justify-between"><p className="text-xs font-semibold text-foreground">Direct connections</p><span className="text-[10px] text-muted-foreground">{related.length}</span></div><div className="max-h-64 space-y-2 overflow-y-auto">{related.map(({ edge, entity, outgoing }) => <button key={edge.id} type="button" onClick={() => setSelectedId(entity.id)} className="flex w-full items-center gap-2 rounded-lg border border-border p-2 text-left hover:bg-muted/50"><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-foreground">{entity.name}</span><span className="text-[10px] text-muted-foreground">{edge.type.replaceAll("_", " ")} · {outgoing ? "outgoing" : "incoming"}</span></span>{outgoing ? <ArrowDownRight className="h-3.5 w-3.5 text-muted-foreground" /> : <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />}</button>)}{!related.length && <p className="text-xs text-muted-foreground">No direct relationships registered.</p>}</div></div></>}
        </section>

        <section className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground" /><h3 className="text-sm font-semibold text-foreground">Find anything</h3></div><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search entities, areas, IDs..." className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15" /><select value={type} onChange={(event) => setType(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"><option value="ALL">All entity types</option>{aetherProjectEntityTypes.filter((item) => item !== "project").map((item) => <option key={item} value={item}>{typeLabels[item]}</option>)}</select><select value={experience} onChange={(event) => setExperience(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"><option value="ALL">All experience connections</option><option value="AETHER_AI">Aether AI</option><option value="MASTER_ADMIN">Master Admin</option><option value="SHARED">Shared capability</option></select><p className="mt-2 text-[10px] text-muted-foreground">Showing {visible.length} of {aetherProjectEntities.length} mapped entities.</p><div className="mt-3 max-h-64 space-y-2 overflow-y-auto">{visible.slice(0, 30).map((entity) => <button key={entity.id} type="button" onClick={() => setSelectedId(entity.id)} className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition ${selectedId === entity.id ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "text-foreground hover:bg-muted"}`}><span className="block truncate font-medium">{entity.name}</span><span className="mt-0.5 block text-[10px] text-muted-foreground">{typeLabels[entity.type]} · {entity.area}</span></button>)}{visible.length > 30 && <p className="px-2 py-1 text-[10px] text-muted-foreground">Refine search to see more results.</p>}</div></section>

        <section className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center gap-2"><ClipboardCopy className="h-4 w-4 text-muted-foreground" /><h3 className="text-sm font-semibold text-foreground">Change proposal</h3></div><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Prepare a review note for this entity. Nothing is saved or applied.</p><textarea value={proposal} onChange={(event) => setProposal(event.target.value)} rows={3} placeholder="What should change?" className="mt-3 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground outline-none focus:border-emerald-500" /><textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} placeholder="Why is this needed?" className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground outline-none focus:border-emerald-500" /><button type="button" disabled={!proposal.trim()} onClick={copyProposal} className="mt-2 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"><ClipboardCopy className="h-3.5 w-3.5" />Copy review proposal</button>{copied && <p className="mt-2 flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" />Copied to clipboard</p>}<p className="mt-3 text-[10px] leading-4 text-muted-foreground">Source changes and deployment require separate review and manual approval.</p></section>
      </aside>
    </div>
    <div className="rounded-xl border border-border bg-muted/30 p-3 text-[11px] leading-5 text-muted-foreground"><strong className="text-foreground">Data boundary:</strong> This page visualizes code-managed architecture metadata. It does not read or modify live Tasks, Users, Providers, Models, Resources, Executions or operational database records. The map is a reviewed source registry, not a live runtime scanner.</div>
  </AdminPageContainer>;
}

const graphDotStyles = { project:"bg-emerald-500", management:"bg-teal-500", workflow:"bg-blue-500", ai_system:"bg-fuchsia-500", component:"bg-violet-500", api:"bg-rose-500" };
const graphTypeOrder = ["project","module","management","ai_system","workflow","ability","component","dependency","infrastructure","api","page"];
const graphNodeColors = { project:"#059669", module:"#0d9488", management:"#0f766e", ai_system:"#c026d3", workflow:"#2563eb", ability:"#4f46e5", component:"#7c3aed", dependency:"#d97706", infrastructure:"#ea580c", api:"#e11d48", page:"#0284c7" };

function ArchitectureGraph({ entities, relationships, selectedId, onSelect, expandedWorkflow, expandedAdminAiMapping, expandedDevelopmentTasks, onCloseExpanded }) {
  const [zoom,setZoom] = useState(1);
  const [offset,setOffset] = useState({x:0,y:0});
  const [drag,setDrag] = useState(null);
  const grouped = graphTypeOrder.map((kind)=>({kind,items:entities.filter((entity)=>entity.type===kind)})).filter((group)=>group.items.length);
  const nodes = [];
  const positions = new Map();
  const groupLabels = [];
  const width=1200, rowHeight=118, top=70, maxNodesPerRow=7;
  let rowCursor=0;
  grouped.forEach((group)=>{
    const chunks=[];
    for(let index=0;index<group.items.length;index+=maxNodesPerRow) chunks.push(group.items.slice(index,index+maxNodesPerRow));
    chunks.forEach((items,chunkIndex)=>{
      const y=top+rowCursor*rowHeight;
      if(chunkIndex===0) groupLabels.push({label:typeLabels[group.kind]||group.kind,y:y-35});
      const gap=width/(items.length+1);
      items.forEach((entity,index)=>{
        const node={entity,x:gap*(index+1),y};
        nodes.push(node); positions.set(entity.id,node);
      });
      rowCursor+=1;
    });
  });
  const height=Math.max(460,top+rowCursor*rowHeight+35);
  const edges=relationships.filter((edge)=>positions.has(edge.from)&&positions.has(edge.to));
  const onPointerDown=(event)=>{if(event.target.closest("button"))return;event.currentTarget.setPointerCapture(event.pointerId);setDrag({x:event.clientX-offset.x,y:event.clientY-offset.y});};
  const onPointerMove=(event)=>{if(drag)setOffset({x:event.clientX-drag.x,y:event.clientY-drag.y});};
  const onPointerUp=()=>setDrag(null);
  return <div className="relative">
    <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-xl border border-border bg-background/95 p-1 shadow-sm">
      <button type="button" aria-label="Zoom out" onClick={()=>setZoom((value)=>Math.max(.65,Number((value-.15).toFixed(2))))} className="rounded-lg px-2.5 py-1.5 text-sm text-foreground hover:bg-muted">−</button>
      <span className="min-w-12 text-center text-[10px] tabular-nums text-muted-foreground">{Math.round(zoom*100)}%</span>
      <button type="button" aria-label="Zoom in" onClick={()=>setZoom((value)=>Math.min(1.8,Number((value+.15).toFixed(2))))} className="rounded-lg px-2.5 py-1.5 text-sm text-foreground hover:bg-muted">+</button>
      <button type="button" onClick={()=>{setZoom(1);setOffset({x:0,y:0});}} className="rounded-lg px-2 py-1.5 text-[10px] text-muted-foreground hover:bg-muted">Reset</button>
    </div>
    <div className="h-[560px] cursor-grab overflow-hidden bg-[radial-gradient(circle_at_1px_1px,hsl(var(--border))_1px,transparent_0)] [background-size:22px_22px] active:cursor-grabbing [touch-action:none]" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Interactive Aether architecture relationship graph" className="h-full w-full select-none" preserveAspectRatio="xMidYMin meet">
        <defs><marker id="architecture-arrow" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="none" stroke="currentColor" strokeOpacity=".5" strokeWidth="1"/></marker></defs>
          <g transform={`translate(${offset.x} ${offset.y}) translate(${width/2} ${height/2}) scale(${zoom}) translate(-${width/2} -${height/2})`}>
          {groupLabels.map((item,index)=><text key={`${item.label}-${index}`} x="14" y={item.y} fontSize="11" fontWeight="700" fill="currentColor" opacity=".55">{item.label.toUpperCase()}</text>)}
          {edges.map((edge,index)=>{const from=positions.get(edge.from),to=positions.get(edge.to);const mx=(from.x+to.x)/2,my=(from.y+to.y)/2;return <g key={edge.id||index}><line x1={from.x} y1={from.y+17} x2={to.x} y2={to.y-17} stroke="currentColor" strokeOpacity=".28" strokeWidth="1.3" markerEnd="url(#architecture-arrow)"/><rect x={mx-31} y={my-8} width="62" height="16" rx="5" fill="hsl(var(--card))" fillOpacity=".9"/><text x={mx} y={my+2.5} textAnchor="middle" fontSize="7.5" fill="currentColor" opacity=".72">{edge.type.replaceAll("_"," ")}</text></g>;})}
          {nodes.map(({entity,x,y})=><g key={entity.id} role="button" tabIndex="0" aria-label={`Select ${entity.name}`} onClick={()=>onSelect(entity.id)} onKeyDown={(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();onSelect(entity.id);}}} className="cursor-pointer">
            <rect x={x-66} y={y-21} width="132" height="42" rx="11" fill={selectedId===entity.id?"#064e3b":"currentColor"} fillOpacity={selectedId===entity.id?1:0.045} stroke={selectedId===entity.id?"#10b981":graphNodeColors[entity.type]||"#64748b"} strokeWidth={selectedId===entity.id?2.8:1.5}/>
            <circle cx={x-53} cy={y} r="4" fill={selectedId===entity.id?"#6ee7b7":graphNodeColors[entity.type]||"#64748b"}/>
            <text x={x-43} y={y+3.5} fontSize="10" fontWeight="600" fill={selectedId===entity.id?"#ffffff":"currentColor"}>{entity.name.length>17?entity.name.slice(0,16)+"…":entity.name}</text>
          </g>)}
        </g>
      </svg>
    </div>
    {expandedWorkflow && <div className="border-t border-border bg-gradient-to-r from-emerald-500/5 via-background to-cyan-500/5 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Workflow micro-pipeline · 6 steps</p><h4 className="mt-1 text-sm font-semibold text-foreground">{expandedWorkflow.name}</h4><p className="mt-1 text-[11px] text-muted-foreground">Select a workflow node to open its detailed sequence here. This is the design decomposition, not a live run.</p></div><button type="button" onClick={onCloseExpanded} className="rounded-lg border border-border px-2.5 py-1.5 text-[10px] font-semibold text-muted-foreground hover:bg-muted">Close detail</button></div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{expandedWorkflow.steps.map((step,index)=><div key={index} className="relative rounded-xl border border-border bg-card p-3"><div className="flex items-center gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">{String(index+1).padStart(2,"0")}</span><span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{["Entry","Understand & validate","Prepare & decide","Perform","Check & record","Exit & recovery"][index]}</span></div><p className="mt-2 text-xs leading-5 text-foreground">{step}</p></div>)}</div>
    </div>}
    {expandedWorkflow?.owner === "MASTER_ADMIN" && expandedAdminAiMapping && <div className="border-t border-border bg-gradient-to-r from-teal-500/5 via-background to-emerald-500/5 p-4 sm:p-5">
      <div className="mb-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">Master Admin · AI Task Purpose Mapping</p><h4 className="mt-1 text-sm font-semibold text-foreground">What Admin does · How AI can help · Who authorizes execution</h4><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{expandedAdminAiMapping.purpose} This is a design-level capability map, not proof that every AI action is implemented or enabled.</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        {[["Master Admin responsibilities",expandedAdminAiMapping.adminActions],["AI handling methods",expandedAdminAiMapping.aiMethods],["Required AI capabilities",expandedAdminAiMapping.capabilities],["Expected outcomes",expandedAdminAiMapping.outcome]].map(([label,values])=><div key={label} className="rounded-xl border border-border bg-card p-3"><h5 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</h5>{Array.isArray(values)?<ul className="space-y-1.5">{values.map((value,index)=><li key={index} className="flex gap-2 text-xs leading-5 text-foreground"><span className="text-teal-600">•</span><span>{value}</span></li>)}</ul>:<p className="text-xs leading-5 text-foreground">{values}</p>}</div>)}
      </div>
      <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"><h5 className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">Execution authority & guardrails</h5><p className="mt-1 text-xs leading-5 text-foreground">{expandedAdminAiMapping.authority}</p><ul className="mt-2 space-y-1">{expandedAdminAiMapping.guardrails.map((item,index)=><li key={index} className="text-[11px] leading-5 text-muted-foreground">• {item}</li>)}</ul></div>
    </div>}
    {expandedWorkflow?.owner === "MASTER_ADMIN" && expandedDevelopmentTasks?.length > 0 && <div className="border-t border-border bg-gradient-to-r from-indigo-500/5 via-background to-violet-500/5 p-4 sm:p-5"><div className="mb-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Development Task Mapping · Proposed backlog</p><h4 className="mt-1 text-sm font-semibold text-foreground">What must be developed to enable these AI capabilities?</h4><p className="mt-1 text-[11px] leading-5 text-muted-foreground">These are proposed development tasks derived from the capability gaps. They are not yet saved as real Task Management records.</p></div><div className="space-y-3">{expandedDevelopmentTasks.map((item,index)=><article key={item.title} className="rounded-xl border border-border bg-card p-3 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div className="flex min-w-0 items-start gap-2"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">{String(index+1).padStart(2,"0")}</span><div><h5 className="text-xs font-semibold text-foreground">{item.title}</h5><p className="mt-1 text-[11px] leading-5 text-muted-foreground">{item.objective}</p></div></div><span className="rounded-full bg-muted px-2 py-1 text-[9px] font-semibold text-muted-foreground">{item.priority} · {item.status}</span></div><div className="mt-3 grid gap-3 md:grid-cols-3">{[["Deliverables",item.deliverables],["Dependencies",item.dependencies],["Acceptance criteria",item.acceptanceCriteria]].map(([label,values])=><div key={label}><p className="mb-1.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><ul className="space-y-1">{values.map((value,i)=><li key={i} className="text-[10px] leading-4 text-foreground">• {value}</li>)}</ul></div>)}</div></article>)}</div></div>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5"><p className="text-[10px] text-muted-foreground">The graph is a code-managed architecture registry. Select a functional area to inspect its registered slice; this is not live execution telemetry.</p><p className="text-[10px] text-muted-foreground">{nodes.length} nodes · {edges.length} labelled connections</p></div>
  </div>;
}

function Detail({ title, values }) {
  return <div><h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4><ul className="space-y-1">{values.map((value) => <li key={value} className="rounded-lg bg-muted/50 px-2.5 py-2 text-xs text-foreground">{value}</li>)}</ul></div>;
}
function AuditMetric({ label, value }) {
  return <div className="rounded-xl bg-muted/50 p-3"><p className="text-2xl font-semibold text-foreground">{value}</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">{label}</p></div>;
}
function EmptyState() {
  return <div className="rounded-xl border border-dashed border-border p-8 text-center"><p className="text-sm font-medium text-foreground">No matching workflows</p><p className="mt-1 text-xs text-muted-foreground">Change the search or experience filters to see more.</p></div>;
}
