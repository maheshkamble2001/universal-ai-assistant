import { useMemo, useState } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, Boxes, CheckCircle2, ClipboardCopy,
  GitBranch, Layers3, Network, Search, ShieldAlert, Workflow,
} from "lucide-react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import {
  AETHER_PROJECT_MAP_SOURCE, AETHER_PROJECT_MAP_VERSION,
  aetherProjectEntities, aetherProjectEntityTypes, aetherProjectRelationships,
} from "../../../config/aetherProjectMap";

const experienceLabels = { AETHER_AI: "Aether AI", MASTER_ADMIN: "Master Admin", SHARED: "Shared capability" };
const typeLabels = { project: "Project", management: "Management", workflow: "Workflow", ai_system: "AI System", ability: "AI Ability", module: "Module", component: "Component", dependency: "Dependency", page: "UI Page", api: "API Endpoint", infrastructure: "Infrastructure" };
const getConnectedWorkflowOwners = (entity) => {
  if (entity.owner) return [entity.owner];
  const connectedWorkflowIds = new Set();
  for (const edge of aetherProjectRelationships) {
    const otherId = edge.from === entity.id ? edge.to : edge.to === entity.id ? edge.from : null;
    if (!otherId) continue;
    const relatedEntity = aetherProjectEntities.find((item) => item.id === otherId);
    if (relatedEntity?.type === "workflow" && relatedEntity.owner) connectedWorkflowIds.add(relatedEntity.owner);
  }
  return [...connectedWorkflowIds];
};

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

export default function WorkflowManagementPage() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("ALL");
  const [experience, setExperience] = useState("ALL");
  const [selectedId, setSelectedId] = useState("project:aether");
  const [proposal, setProposal] = useState("");
  const [reason, setReason] = useState("");
  const [copied, setCopied] = useState(false);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return aetherProjectEntities.filter((entity) => {
      if (type !== "ALL" && entity.type !== type) return false;
      if (experience !== "ALL" && !getConnectedWorkflowOwners(entity).includes(experience)) return false;
      return !query || [entity.name, entity.area, entity.summary, entity.id]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [search, type, experience]);

  const selected = visible.find((item) => item.id === selectedId)
    || aetherProjectEntities.find((item) => item.id === selectedId) || visible[0] || null;
  const connected = selected ? aetherProjectRelationships.filter((edge) => edge.from === selected.id || edge.to === selected.id) : [];
  const related = connected.map((edge) => ({
    edge,
    entity: aetherProjectEntities.find((item) => item.id === (edge.from === selected.id ? edge.to : edge.from)),
    outgoing: edge.from === selected.id,
  })).filter((item) => item.entity);
  // Traverse only relationships that express dependency or implementation flow.
  // "contains" is deliberately excluded because it is organizational grouping, not impact.
  const impactAnalysis = useMemo(() => {
    if (!selected) return [];
    const impactEdges = aetherProjectRelationships.filter((edge) =>
      ["depends_on", "uses", "implements", "exposes", "calls", "connects_to"].includes(edge.type)
    );
    const queue = [{ id: selected.id, depth: 0, path: [] }];
    const visited = new Set([selected.id]);
    const results = [];

    while (queue.length) {
      const current = queue.shift();
      for (const edge of impactEdges) {
        let nextId = null;
        if (edge.type === "depends_on" || edge.type === "uses") {
          if (edge.to === current.id) nextId = edge.from;
        } else if (edge.type === "connects_to") {
          if (edge.from === current.id) nextId = edge.to;
          else if (edge.to === current.id) nextId = edge.from;
        } else if (edge.from === current.id) {
          nextId = edge.to;
        }
        if (!nextId || visited.has(nextId)) continue;
        visited.add(nextId);
        const nextPath = [...current.path, edge.type];
        const entity = aetherProjectEntities.find((item) => item.id === nextId);
        if (entity) results.push({ entity, depth: current.depth + 1, path: nextPath });
        queue.push({ id: nextId, depth: current.depth + 1, path: nextPath });
      }
    }
    return results;
  }, [selected]);

  const impactedWorkflows = impactAnalysis.filter(({ entity }) => entity.type === "workflow");
  const directImpacts = impactAnalysis.filter((item) => item.depth === 1);
  const indirectImpacts = impactAnalysis.filter((item) => item.depth > 1);

  const count = (kind) => aetherProjectEntities.filter((item) => item.type === kind).length;
  const countOwnedWorkflows = (owner) => aetherProjectEntities.filter((item) => item.type === "workflow" && item.owner === owner).length;
  const coverageAudit = useMemo(() => {
    const workflows = aetherProjectEntities.filter((item) => item.type === "workflow");
    const isolatedEntities = aetherProjectEntities.filter((entity) =>
      !aetherProjectRelationships.some((edge) => edge.from === entity.id || edge.to === entity.id)
    );
    const missingComponents = workflows.filter((flow) => {
      const implementsEdge = aetherProjectRelationships.some((edge) => edge.to === flow.id && edge.type === "implements");
      const usesComponent = aetherProjectRelationships.some((edge) => edge.from === flow.id && edge.type === "uses"
        && aetherProjectEntities.some((entity) => entity.id === edge.to && entity.type === "component"));
      return !implementsEdge && !usesComponent;
    });
    const missingEntrypoints = workflows.filter((flow) =>
      !aetherProjectRelationships.some((edge) => edge.from === flow.id && ["exposes", "calls"].includes(edge.type))
    );
    const brokenRelationships = aetherProjectRelationships.filter((edge) =>
      !aetherProjectEntities.some((entity) => entity.id === edge.from)
      || !aetherProjectEntities.some((entity) => entity.id === edge.to)
    );
    const apiMounts = aetherProjectEntities.filter((entity) => entity.type === "api" && entity.routeKind === "router_mount").length;
    const directApiRoutes = aetherProjectEntities.filter((entity) => entity.type === "api" && entity.routeKind === "direct_route").length;
    return { workflowCount: workflows.length, isolatedEntities, missingComponents, missingEntrypoints, brokenRelationships, apiMounts, directApiRoutes };
  }, []);
  const graphNodes = related.slice(0, 14);
  const proposalText = [
    "# Aether Project Change Proposal", "",
    `Target: ${selected?.name || "Unselected architecture item"}`,
    `Target ID: ${selected?.id || "N/A"}`, "",
    "## Proposed change", proposal.trim() || "(Describe the proposed change.)", "",
    "## Reason / expected outcome", reason.trim() || "(Add the reason and expected outcome.)", "",
    "## Direct relationships", ...related.map(({ entity, edge }) => `- ${entity.name} (${edge.type})`), "",
    "## Potentially impacted items", ...impactAnalysis.map(({ entity, depth, path }) => `- ${entity.name} (${depth === 1 ? "direct" : "indirect"}; ${path.join(" → ")})`), "",
    "## Safety", "- Review artifact only; nothing has been changed.",
    "- Implementation and deployment require explicit manual approval.",
  ].join("\n");
  const copyProposal = async () => {
    try { await navigator.clipboard.writeText(proposalText); setCopied(true); }
    catch { setCopied(false); }
  };

  return (
    <AdminPageContainer>
      <PageHeader title="Aether Project Mapping & Relationships"
        description="Code-managed map of Aether workflows, components, dependencies, UI pages and API entrypoints." />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div><p className="font-medium text-foreground">Static project architecture map</p>
          <p className="mt-1 text-xs text-muted-foreground">{AETHER_PROJECT_MAP_SOURCE} · Version {AETHER_PROJECT_MAP_VERSION}</p></div>
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldAlert className="h-3.5 w-3.5" /> No operational database connection
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Layers3} label="Managements" value={count("management")} />
        <Metric icon={Workflow} label="Workflows" value={count("workflow")} />
        <Metric icon={Boxes} label="AI Systems & Abilities" value={count("ai_system") + count("ability")} />
        <Metric icon={GitBranch} label="Modules & Components" value={count("module") + count("component")} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(experienceLabels).map(([owner, label]) => <div key={owner} className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{countOwnedWorkflows(owner)}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Mapped workflows</p>
        </div>)}
      </div>

      <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
        Additional mapped items: {count("dependency")} dependencies · {count("api")} API endpoints · {count("page")} UI pages · {count("infrastructure")} infrastructure boundaries.
      </div>

      <section className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Network className="h-4 w-4" /> Dependency Graph Explorer</h2>
              <p className="mt-1 text-xs text-muted-foreground">Select any item to inspect its direct architecture connections.</p></div>
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">{related.length} edges</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 sm:col-span-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Selected node</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{selected?.name || "Select an architecture item"}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{selected ? typeLabels[selected.type] : "Architecture node"}</p>
            </div>
            {graphNodes.length ? graphNodes.map(({ edge, entity, outgoing }) => <button key={edge.id} type="button"
              onClick={() => { setSelectedId(entity.id); setType("ALL"); }}
              className="min-w-0 rounded-lg border border-border p-3 text-left transition hover:border-emerald-500/50 hover:bg-muted/50">
              <p className="truncate text-xs font-semibold text-foreground">{entity.name}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{outgoing ? "Selected → Node" : "Node → Selected"}</p>
              <p className="mt-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">{edge.type.replaceAll("_", " ")}</p>
            </button>) : <p className="text-xs text-muted-foreground sm:col-span-3">No direct graph connections for the selected item.</p>}
          </div>
          {related.length > graphNodes.length && <p className="mt-3 text-xs text-muted-foreground">Showing first {graphNodes.length} of {related.length} direct connections. Use the Relationships panel to inspect all edges.</p>}
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Activity className="h-4 w-4" /> Architecture Coverage Audit</h2>
              <p className="mt-1 text-xs text-muted-foreground">Static registry consistency checks; not a live source-code scanner.</p></div>
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">{coverageAudit.workflowCount} workflows</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <AuditMetric label="Workflows missing components" value={coverageAudit.missingComponents.length} />
            <AuditMetric label="Workflows missing entrypoints" value={coverageAudit.missingEntrypoints.length} />
            <AuditMetric label="Isolated map entities" value={coverageAudit.isolatedEntities.length} />
            <AuditMetric label="Broken relationship endpoints" value={coverageAudit.brokenRelationships.length} />
          </div>
          <div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
            API inventory: {coverageAudit.apiMounts} router mounts and {coverageAudit.directApiRoutes} direct HTTP routes. Router mounts do not count nested endpoints.
          </div>
          {(coverageAudit.missingComponents.length > 0 || coverageAudit.missingEntrypoints.length > 0 || coverageAudit.isolatedEntities.length > 0 || coverageAudit.brokenRelationships.length > 0)
            ? <div className="mt-3 space-y-2">
              {coverageAudit.missingComponents.length > 0 && <AuditList title="Workflows without component links" items={coverageAudit.missingComponents} onSelect={(id) => { setSelectedId(id); setType("ALL"); }} />}
              {coverageAudit.missingEntrypoints.length > 0 && <AuditList title="Workflows without entrypoint links" items={coverageAudit.missingEntrypoints} onSelect={(id) => { setSelectedId(id); setType("ALL"); }} />}
              {coverageAudit.isolatedEntities.length > 0 && <AuditList title="Isolated architecture items" items={coverageAudit.isolatedEntities} onSelect={(id) => { setSelectedId(id); setType("ALL"); }} />}
              {coverageAudit.brokenRelationships.length > 0 && <p className="text-xs text-rose-600">Some relationships reference missing entity IDs.</p>}
            </div>
            : <p className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" /> No registry consistency gaps detected by these checks.</p>}
        </div>
      </section>

      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <p className="font-semibold text-foreground">Independent experience boundaries</p>
        <p className="mt-1 leading-6 text-muted-foreground">Aether AI and Master Admin have separate product experiences, navigation and design ownership. “Shared capability” marks a backend or workflow contract used across both; it does not merge their screens or user journeys. The owner filter applies to workflow nodes only.</p>
      </div>

      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm">
        <p className="font-semibold text-foreground">Architecture-only boundary</p>
        <p className="mt-1 leading-6 text-muted-foreground">This map describes source-code architecture only. It does not read or modify live Tasks, Users, Providers, Models, Resources, Executions or operational database records. Update the code-managed map through reviewed source changes; approval here never deploys code.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.82fr)_minmax(0,1.18fr)]">
        <section className="min-w-0 rounded-xl border border-border bg-card">
          <div className="space-y-3 border-b border-border p-4">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search architecture items..."
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500" /></div>
            <select value={type} onChange={(event) => setType(event.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
              <option value="ALL">All architecture types</option>
              {aetherProjectEntityTypes.filter((item) => item !== "project").map((item) => <option key={item} value={item}>{typeLabels[item]}</option>)}
            </select>
            <label className="block text-xs font-medium text-muted-foreground">Experience connection</label>
            <select value={experience} onChange={(event) => setExperience(event.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
              <option value="ALL">All experiences</option>
              <option value="AETHER_AI">Aether AI</option>
              <option value="MASTER_ADMIN">Master Admin</option>
              <option value="SHARED">Shared capabilities</option>
            </select>
            <p className="text-xs text-muted-foreground">{visible.length} of {aetherProjectEntities.length} architecture items</p>
          </div>
          <div className="max-h-[680px] divide-y divide-border overflow-y-auto">
            {visible.map((entity) => <button key={entity.id} type="button" onClick={() => setSelectedId(entity.id)}
              className={`block w-full px-4 py-3 text-left transition hover:bg-muted/60 ${selected?.id === entity.id ? "bg-emerald-500/5" : ""}`}>
              <div className="flex items-start justify-between gap-2"><span className="font-medium text-foreground">{entity.name}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${typeStyles[entity.type]}`}>{typeLabels[entity.type]}</span></div>
              <p className="mt-1 text-xs text-muted-foreground">{entity.area} · {entity.status}</p>
              {getConnectedWorkflowOwners(entity).length > 0 && <p className="mt-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">{getConnectedWorkflowOwners(entity).map((owner) => experienceLabels[owner] || owner).join(" · ")}</p>}
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{entity.summary}</p>
            </button>)}
            {!visible.length && <p className="p-6 text-center text-sm text-muted-foreground">No architecture items match this search.</p>}
          </div>
        </section>

        <section className="min-w-0 space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
            {!selected ? <p className="text-sm text-muted-foreground">Select an architecture item.</p> : <>
              <div className="flex flex-wrap items-start justify-between gap-3"><div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">{typeLabels[selected.type]} · {selected.area}</p>
                {selected.owner && <p className="mt-1 text-xs text-muted-foreground">Workflow owner: {experienceLabels[selected.owner] || selected.owner}</p>}
                <h2 className="mt-1 text-xl font-semibold text-foreground">{selected.name}</h2></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${typeStyles[selected.type]}`}>{selected.status}</span></div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{selected.summary}</p>
              <p className="mt-3 break-all font-mono text-[11px] text-muted-foreground">{selected.id}</p>
              {selected.entrypoints?.length > 0 && <Detail title="Entrypoints" values={selected.entrypoints} />}
              {selected.impacts?.length > 0 && <Detail title="Potential impact areas" values={selected.impacts} />}
              <div className="mt-5 border-t border-border pt-4">
                <div className="mb-3 flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Network className="h-4 w-4" /> Relationships</h3>
                  <span className="text-xs text-muted-foreground">{related.length} connections</span></div>
                {related.length ? <div className="space-y-2">{related.map(({ edge, entity, outgoing }) => <button key={edge.id} type="button"
                  onClick={() => { setSelectedId(entity.id); setType("ALL"); }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted/50">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{entity.name}</span>
                    <span className="text-xs text-muted-foreground">{edge.type.replaceAll("_", " ")} · {outgoing ? "outgoing" : "incoming"}</span></span>
                  {outgoing ? <ArrowDownRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </button>)}</div> : <p className="text-sm text-muted-foreground">No relationships registered for this item.</p>}
              </div>
            </>}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Activity className="h-4 w-4" /> Change impact analysis</h3>
            <p className="mt-1 text-xs text-muted-foreground">Impact paths follow dependency, usage, implementation, exposure and API-call relationships. Organizational "contains" links are excluded. Results are potential source-architecture impact, not proof of runtime impact.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xl font-semibold text-foreground">{directImpacts.length}</p><p className="text-xs text-muted-foreground">Directly affected</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xl font-semibold text-foreground">{indirectImpacts.length}</p><p className="text-xs text-muted-foreground">Indirectly affected</p></div>
              <div className="rounded-lg bg-muted/50 p-3"><p className="text-xl font-semibold text-foreground">{impactedWorkflows.length}</p><p className="text-xs text-muted-foreground">Affected workflows</p></div>
            </div>
            {impactAnalysis.length ? <div className="mt-3 space-y-2">
              {impactAnalysis.map(({ entity, depth, path }) =>
                <button key={entity.id} type="button" onClick={() => { setSelectedId(entity.id); setType("ALL"); }}
                  className="flex w-full items-start justify-between gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted/50">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{entity.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{path.join(" → ")}</span></span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">{depth === 1 ? "Direct" : `Level ${depth}`}</span>
                </button>
              )}
            </div> : <p className="mt-3 text-sm text-muted-foreground">No dependency-driven impact path is registered for this item. Grouping relationships are intentionally excluded.</p>}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><ClipboardCopy className="h-4 w-4" /> Change proposal</h3>
            <p className="mt-1 text-xs text-muted-foreground">Prepare a proposal for review. This does not save or apply a code change.</p>
            <label className="mt-3 block text-xs font-medium text-foreground">Proposed architecture change</label>
            <textarea value={proposal} onChange={(event) => setProposal(event.target.value)} rows={3}
              placeholder="Describe what should change..." className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground" />
            <label className="mt-3 block text-xs font-medium text-foreground">Reason / expected outcome</label>
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2}
              placeholder="Why is this change needed?" className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground" />
            <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" onClick={copyProposal} disabled={!proposal.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <ClipboardCopy className="h-3.5 w-3.5" /> Copy proposal</button>
              {copied && <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Copied</span>}</div>
            <div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground"><span className="font-semibold text-foreground">Manual approval required:</span> copied proposals are review material only. Source changes, tests and deployment remain separate controlled steps.</div>
          </div>
        </section>
      </div>
    </AdminPageContainer>
  );
}

function Metric({ icon: Icon, label, value }) {
  return <div className="rounded-xl border border-border bg-card p-4">
    <div className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4" />{label}</div>
    <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
  </div>;
}
function Detail({ title, values }) {
  return <div className="mt-4"><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
    <ul className="space-y-1.5">{values.map((value) => <li key={value} className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-foreground">{value}</li>)}</ul></div>;
}

function AuditMetric({ label, value }) {
  return <div className="rounded-lg bg-muted/50 p-3">
    <p className="text-xl font-semibold text-foreground">{value}</p>
    <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{label}</p>
  </div>;
}
function AuditList({ title, items, onSelect }) {
  return <div><p className="mb-1 text-xs font-semibold text-foreground">{title}</p>
    <div className="flex flex-wrap gap-1.5">{items.slice(0, 8).map((item) =>
      <button key={item.id} type="button" onClick={() => onSelect(item.id)}
        className="rounded-md border border-border px-2 py-1 text-[10px] text-muted-foreground hover:bg-muted">{item.name}</button>
    )}{items.length > 8 && <span className="px-2 py-1 text-[10px] text-muted-foreground">+{items.length - 8} more</span>}</div>
  </div>;
}
