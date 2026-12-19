import { useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bot, Boxes, CheckCircle2, Code2,
  Database, GitBranch, Layers3, Network, Search, ShieldAlert, Workflow,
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
import WorkflowPerspectiveWorkspace from "../components/WorkflowPerspectiveWorkspace";

const owners = [
  { id: "ALL", label: "All perspectives", icon: Network },
  { id: "MASTER_ADMIN", label: "Master Admin", icon: Database },
  { id: "DEVELOPER", label: "Developer", icon: Code2 },
  { id: "AETHER_AI", label: "Aether AI", icon: Bot },
];
const typeLabels = { project: "Project", management: "Management", workflow: "Workflow", ai_system: "AI system", ability: "Ability", module: "Module", component: "Component", dependency: "Dependency", page: "UI page", api: "API", infrastructure: "Infrastructure" };
const ownerLabel = (owner) => owner === "MASTER_ADMIN" ? "Master Admin" : owner === "AETHER_AI" ? "Aether AI" : owner === "SHARED" ? "Shared contract" : "Unassigned";
const ownerFor = (entity) => entity.owner || (entity.type === "management" ? "MASTER_ADMIN" : null);
const cx = (...values) => values.filter(Boolean).join(" ");

function Metric({ icon: Icon, label, value, note }) {
  return <div className="rounded-2xl border border-border bg-card p-4">
    <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{label}</span><span className="rounded-xl bg-muted p-2"><Icon className="h-4 w-4 text-muted-foreground" /></span></div>
    <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
    {note && <p className="mt-1 text-[10px] text-muted-foreground">{note}</p>}
  </div>;
}

function FlowCard({ flow, selected, onSelect }) {
  const key = flow.id.split(":").pop();
  const steps = aetherWorkflowMicroFlows[key]?.steps || [];
  const relatedCount = aetherProjectRelationships.filter((edge) => edge.from === flow.id || edge.to === flow.id).length;
  return <button type="button" onClick={onSelect} className={cx("w-full rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500", selected ? "border-emerald-500 bg-emerald-500/5 shadow-sm" : "border-border bg-card")}>
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{flow.area}</p><h3 className="mt-1 text-sm font-semibold text-foreground">{flow.name}</h3></div><span className="shrink-0 rounded-full bg-blue-500/10 px-2 py-1 text-[9px] font-semibold text-blue-700 dark:text-blue-300">{ownerLabel(flow.owner)}</span></div>
    <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{flow.summary}</p>
    <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground"><span className="inline-flex items-center gap-1"><Workflow className="h-3 w-3" />{steps.length} micro steps</span><span className="inline-flex items-center gap-1"><GitBranch className="h-3 w-3" />{relatedCount} connections</span><span>{flow.status}</span></div>
  </button>;
}

export default function WorkflowManagementPage() {
  const [activePerspective, setActivePerspective] = useState("ALL");
  const [activeView, setActiveView] = useState("pipeline");
  const [area, setArea] = useState("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("workflow:chat-assistant");
  const [showDetail, setShowDetail] = useState(true);

  const workflows = useMemo(() => aetherProjectEntities.filter((item) => item.type === "workflow"), []);
  const areas = useMemo(() => [...new Set(workflows.map((item) => item.area))].sort(), [workflows]);
  const filteredWorkflows = useMemo(() => workflows.filter((flow) => {
    const matchesOwner = activePerspective === "ALL" || flow.owner === activePerspective || (activePerspective === "DEVELOPER" && true);
    const matchesArea = area === "ALL" || flow.area === area;
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || [flow.name, flow.area, flow.summary, flow.id].some((value) => String(value || "").toLowerCase().includes(q));
    return matchesOwner && matchesArea && matchesQuery;
  }), [workflows, activePerspective, area, query]);

  const selected = aetherProjectEntities.find((item) => item.id === selectedId) || workflows[0];
  const selectedKey = selected?.id?.split(":").pop();
  const selectedMicroFlow = selected?.type === "workflow" ? aetherWorkflowMicroFlows[selectedKey] : null;
  const selectedAdminMap = selected?.owner === "MASTER_ADMIN" ? masterAdminAiTaskPurposeMap[selectedKey] || null : null;
  const selectedDevTasks = selected?.owner === "MASTER_ADMIN" ? masterAdminAiDevelopmentTaskMap[selectedKey] || [] : [];
  const related = useMemo(() => selected ? aetherProjectRelationships.filter((edge) => edge.from === selected.id || edge.to === selected.id).map((edge) => {
    const otherId = edge.from === selected.id ? edge.to : edge.from;
    return { edge, entity: aetherProjectEntities.find((item) => item.id === otherId), outgoing: edge.from === selected.id };
  }).filter((item) => item.entity) : [], [selected]);
  const entityTypes = aetherProjectEntityTypes.filter((item) => item !== "project");
  const counts = {
    management: aetherProjectEntities.filter((item) => item.type === "management").length,
    workflows: workflows.length,
    abilities: aetherProjectEntities.filter((item) => ["ai_system", "ability"].includes(item.type)).length,
    components: aetherProjectEntities.filter((item) => ["module", "component"].includes(item.type)).length,
  };
  const selectFlow = (flow) => { setSelectedId(flow.id); setShowDetail(true); };

  return <AdminPageContainer>
    <PageHeader title="Aether Project Mapping & Relationships" description="Explore the complete project pipeline, workflow ownership, implementation layers and the connections between them." />

    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="relative overflow-hidden border-b border-border bg-gradient-to-br from-emerald-500/10 via-card to-cyan-500/10 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border border-emerald-500/10" />
        <div className="pointer-events-none absolute -right-5 -top-14 h-44 w-44 rounded-full border border-cyan-500/10" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Project intelligence workspace</span><span className="text-[10px] text-muted-foreground">Architecture map v{AETHER_PROJECT_MAP_VERSION}</span></div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">One project. Three perspectives.<br className="hidden sm:block" /> Connected workflows.</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Understand what Master Admin manages, what Developers build, how Aether AI works, and how every capability hands work to the next.</p>
          </div>
          <div className="flex max-w-sm items-start gap-2 rounded-xl border border-border bg-background/80 p-3"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /><p className="text-[10px] leading-5 text-muted-foreground"><strong className="text-foreground">Architecture registry</strong><br />{AETHER_PROJECT_MAP_SOURCE}. This is a source-managed map, not live execution telemetry.</p></div>
        </div>
      </div>
      <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
        <Metric icon={Layers3} label="Management domains" value={counts.management} />
        <Metric icon={Workflow} label="Registered workflows" value={counts.workflows} />
        <Metric icon={Bot} label="AI systems & abilities" value={counts.abilities} />
        <Metric icon={Boxes} label="Modules & components" value={counts.components} />
      </div>
    </section>

    <div className="mt-5 flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2">
      {[
        ["pipeline", "Architecture Pipeline", Network],
        ["perspectives", "Perspectives", Layers3],
        ["workflows", "All Workflows", Workflow],
        ["relationships", "Relationships", GitBranch],
      ].map(([id, label, Icon]) => <button key={id} type="button" onClick={() => setActiveView(id)} aria-pressed={activeView === id} className={cx("inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition", activeView === id ? "bg-emerald-700 text-white shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><Icon className="h-4 w-4" />{label}</button>)}
    </div>

    <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <main className="min-w-0 space-y-4">
        {activeView === "pipeline" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-foreground">End-to-end architecture pipeline</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Select a perspective to isolate its responsibilities without hiding cross-workflow dependencies.</p></div><span className="rounded-full bg-muted px-3 py-1 text-[10px] text-muted-foreground">{filteredWorkflows.length} workflows</span></div>
          <div className="mt-4 flex flex-wrap gap-2">{owners.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActivePerspective(id)} aria-pressed={activePerspective === id} className={cx("inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition", activePerspective === id ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" : "border-border text-muted-foreground hover:bg-muted")}><Icon className="h-3.5 w-3.5" />{label}</button>)}</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search workflows, areas..." className="w-full rounded-xl border border-border bg-background py-2.5 pl-9 pr-3 text-xs text-foreground outline-none focus:border-emerald-500" /></label><select value={area} onChange={(event) => setArea(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"><option value="ALL">All functional areas</option>{areas.map((item) => <option key={item} value={item}>{item}</option>)}</select></div>
          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3"><p className="text-xs font-semibold text-foreground">Project foundation → workflow execution → verified outcome</p><p className="mt-1 text-[10px] leading-5 text-muted-foreground">Master Admin maintains structured context and governed resources. Developer connects the screens, services and data contracts. Aether AI consumes permitted context, plans and executes work, then returns evidence and learning signals.</p></div>
            <div className="grid gap-2 md:grid-cols-3">{[
              { title: "01 · Master Admin", text: "Project data · classifications · providers · resources · governance", tone: "border-teal-500/25 bg-teal-500/[0.04]" },
              { title: "02 · Developer", text: "Frontend · APIs · services · persistence · adapters · tests", tone: "border-blue-500/25 bg-blue-500/[0.04]" },
              { title: "03 · Aether AI", text: "Understand · analyse · plan · resolve · execute · verify · learn", tone: "border-violet-500/25 bg-violet-500/[0.04]" },
            ].map((stage) => <div key={stage.title} className={cx("rounded-xl border p-3", stage.tone)}><p className="text-xs font-semibold text-foreground">{stage.title}</p><p className="mt-1 text-[10px] leading-5 text-muted-foreground">{stage.text}</p></div>)}</div>
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"><span className="h-px flex-1 bg-border" />Workflow catalogue<span className="h-px flex-1 bg-border" /></div>
            <div className="grid gap-3 md:grid-cols-2">{filteredWorkflows.map((flow) => <FlowCard key={flow.id} flow={flow} selected={selectedId === flow.id} onSelect={() => selectFlow(flow)} />)}</div>
            {!filteredWorkflows.length && <p className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">No workflows match these filters.</p>}
          </div>
        </section>}

        {activeView === "perspectives" && <section className="space-y-3">
          <div className="rounded-2xl border border-border bg-card p-4"><h3 className="text-base font-semibold text-foreground">Independent ownership, connected by contracts</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Each perspective has its own responsibilities and workspace. Connections represent real dependencies and handoffs—not a merged UI or shared authority.</p></div>
          {owners.slice(1).map(({ id, label, icon: Icon }) => {
            const list = id === "DEVELOPER" ? workflows : workflows.filter((flow) => flow.owner === id || (id === "MASTER_ADMIN" && aetherProjectRelationships.some((edge) => edge.from === flow.id && aetherProjectEntities.some((entity) => entity.id === edge.to && entity.type === "management"))));
            return <div key={id} className="rounded-2xl border border-border bg-card p-4"><div className="mb-3 flex items-center gap-3"><span className="rounded-xl bg-muted p-2.5"><Icon className="h-4 w-4 text-foreground" /></span><div className="min-w-0 flex-1"><h4 className="text-sm font-semibold text-foreground">{label}</h4><p className="text-[10px] text-muted-foreground">{id === "MASTER_ADMIN" ? "Project knowledge, configuration and governance" : id === "DEVELOPER" ? "Implementation path for every workflow" : "Intent, planning, capability use and outcomes"}</p></div><span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">{list.length}</span></div><div className="grid gap-2 sm:grid-cols-2">{list.map((flow) => <FlowCard key={flow.id} flow={flow} selected={selectedId === flow.id} onSelect={() => selectFlow(flow)} />)}</div></div>;
          })}
        </section>}

        {activeView === "workflows" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><h3 className="text-base font-semibold text-foreground">Workflow catalogue</h3><p className="mt-1 text-xs text-muted-foreground">Every registered workflow with its micro-flow count, ownership and direct connections.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{filteredWorkflows.map((flow) => <FlowCard key={flow.id} flow={flow} selected={selectedId === flow.id} onSelect={() => selectFlow(flow)} />)}</div></section>}

        {activeView === "relationships" && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-semibold text-foreground">Relationship explorer</h3><p className="mt-1 text-xs text-muted-foreground">Choose a node to inspect incoming and outgoing links.</p></div><span className="rounded-full bg-muted px-3 py-1 text-[10px] text-muted-foreground">{aetherProjectRelationships.length} links</span></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{aetherProjectEntities.filter((entity) => entity.type === "workflow" || entity.type === "management" || entity.type === "module").map((entity) => <button key={entity.id} type="button" onClick={() => { setSelectedId(entity.id); setShowDetail(true); }} className={cx("rounded-xl border p-3 text-left transition", selectedId === entity.id ? "border-emerald-500 bg-emerald-500/5" : "border-border hover:bg-muted/40")}><p className="text-xs font-semibold text-foreground">{entity.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{typeLabels[entity.type]} · {entity.area}</p></button>)}</div></section>}
      </main>

      <aside className="min-w-0 space-y-4">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-foreground">Relationship inspector</h3><span className="text-[10px] text-muted-foreground">{related.length} links</span></div>
          {selected && <><div className="mt-3"><span className="rounded-full bg-muted px-2 py-1 text-[9px] font-semibold text-muted-foreground">{typeLabels[selected.type] || selected.type}</span><h4 className="mt-2 text-base font-semibold text-foreground">{selected.name}</h4><p className="mt-1 text-xs leading-5 text-muted-foreground">{selected.summary}</p><p className="mt-2 break-all font-mono text-[9px] text-muted-foreground">{selected.id}</p></div><div className="mt-4 space-y-2 border-t border-border pt-3">{related.map(({ edge, entity, outgoing }) => <button key={edge.id} type="button" onClick={() => { setSelectedId(entity.id); setShowDetail(entity.type === "workflow"); }} className="flex w-full items-center gap-2 rounded-lg border border-border p-2 text-left hover:bg-muted/50"><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-foreground">{entity.name}</span><span className="text-[10px] text-muted-foreground">{edge.type.replaceAll("_", " ")} · {outgoing ? "outgoing" : "incoming"}</span></span>{outgoing ? <ArrowDownRight className="h-3.5 w-3.5 text-muted-foreground" /> : <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />}</button>)}{!related.length && <p className="text-xs text-muted-foreground">No direct relationships registered.</p>}</div></>}
          {selected?.type === "workflow" && <button type="button" onClick={() => setShowDetail((value) => !value)} className="mt-3 w-full rounded-xl border border-emerald-500/30 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/5 dark:text-emerald-300">{showDetail ? "Hide" : "Open"} workflow breakdown</button>}
        </section>
        <section className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center gap-2"><Search className="h-4 w-4 text-muted-foreground" /><h3 className="text-sm font-semibold text-foreground">Quick find</h3></div><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search workflow or area..." className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground outline-none focus:border-emerald-500" /><select value={activePerspective} onChange={(event) => setActivePerspective(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"><option value="ALL">All perspectives</option><option value="MASTER_ADMIN">Master Admin</option><option value="DEVELOPER">Developer</option><option value="AETHER_AI">Aether AI</option></select><select value={area} onChange={(event) => setArea(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-foreground"><option value="ALL">All areas</option>{areas.map((item) => <option key={item} value={item}>{item}</option>)}</select><p className="mt-2 text-[10px] text-muted-foreground">Showing {filteredWorkflows.length} of {workflows.length} workflows.</p></section>
        <section className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center gap-2"><Activity className="h-4 w-4 text-muted-foreground" /><h3 className="text-sm font-semibold text-foreground">Map integrity</h3></div><p className="mt-2 text-2xl font-semibold text-foreground">{aetherProjectRelationships.filter((edge) => aetherProjectEntities.some((item) => item.id === edge.from) && aetherProjectEntities.some((item) => item.id === edge.to)).length}</p><p className="text-[10px] text-muted-foreground">Relationships with valid endpoints in the static registry.</p><p className="mt-3 text-[10px] leading-5 text-muted-foreground">This is a static architecture consistency count, not a live health or runtime status.</p></section>
      </aside>
    </div>

    {showDetail && selected?.type === "workflow" && <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-card shadow-sm"><WorkflowPerspectiveWorkspace workflow={selected} microFlow={selectedMicroFlow} entities={aetherProjectEntities} allEntities={aetherProjectEntities} relationships={aetherProjectRelationships} adminAiMapping={selectedAdminMap} developmentTasks={selectedDevTasks} onSelectWorkflow={(id) => { setSelectedId(id); setShowDetail(true); }} onClose={() => setShowDetail(false)} /></div>}
    <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3 text-[10px] leading-5 text-muted-foreground"><strong className="text-foreground">Data boundary:</strong> The page visualizes code-managed architecture metadata and design-level micro-flows. It does not read or mutate live tasks, users, providers, models, resources or execution records. No backend, API or database behavior is changed.</div>
  </AdminPageContainer>;
}
