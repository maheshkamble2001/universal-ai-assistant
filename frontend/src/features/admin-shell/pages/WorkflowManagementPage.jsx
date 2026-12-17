import { useMemo, useState } from "react";
import { Activity, ArrowUpRight, Boxes, GitBranch, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../api/adminApi";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { aetherWorkflowAreas, aetherWorkflowRegistry, AETHER_WORKFLOW_REGISTRY_VERSION } from "../../../config/aetherWorkflowRegistry";

const statusStyles = {
  IMPLEMENTED: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  PARTIAL: "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  PLANNED: "border-slate-500/20 bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

export default function WorkflowManagementPage() {
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [selectedId, setSelectedId] = useState(aetherWorkflowRegistry[0]?.id || "");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [syncError, setSyncError] = useState("");

  const syncRegistry = async () => {
    setSyncing(true);
    setSyncMessage("");
    setSyncError("");
    try {
      const result = await apiRequest("/admin/workflows/sync", {
        method: "POST",
        body: { entries: aetherWorkflowRegistry },
      });
      const summary = result?.data || result?.result?.data || {};
      setSyncMessage(`Registry sync complete: ${summary.created ?? 0} created, ${summary.existing ?? 0} already present. Existing workflows were not overwritten.`);
    } catch (error) {
      setSyncError(error?.message || "Unable to synchronize the workflow registry.");
    } finally {
      setSyncing(false);
    }
  };

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return aetherWorkflowRegistry.filter((flow) => {
      if (area !== "ALL" && flow.area !== area) return false;
      if (status !== "ALL" && flow.status !== status) return false;
      if (!query) return true;
      return [flow.name, flow.summary, flow.area, ...flow.components, ...flow.dependencies]
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [search, area, status]);

  const selected = visible.find((flow) => flow.id === selectedId) || visible[0] || null;
  const implemented = aetherWorkflowRegistry.filter((flow) => flow.status === "IMPLEMENTED").length;
  const partial = aetherWorkflowRegistry.filter((flow) => flow.status === "PARTIAL").length;
  const planned = aetherWorkflowRegistry.filter((flow) => flow.status === "PLANNED").length;

  return (
    <AdminPageContainer>
      <PageHeader
        title="Aether Project Workflow Management"
        description="Central inventory of the project's major workflows, their implementation boundaries, dependencies and affected management areas."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div><p className="font-medium text-foreground">Supabase workflow registry</p><p className="text-xs text-muted-foreground">Import missing registry entries without overwriting existing definitions or approved versions.</p></div>
        <button type="button" onClick={syncRegistry} disabled={syncing} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{syncing ? "Synchronizing..." : "Sync registry to Supabase"}</button>
        {syncMessage && <p role="status" className="w-full text-sm text-emerald-700 dark:text-emerald-300">{syncMessage}</p>}
        {syncError && <p role="alert" className="w-full text-sm text-red-600">{syncError}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><GitBranch className="h-4 w-4" /> Registry version</div><p className="mt-2 text-2xl font-semibold text-foreground">{AETHER_WORKFLOW_REGISTRY_VERSION}</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Activity className="h-4 w-4" /> Implemented flows</div><p className="mt-2 text-2xl font-semibold text-foreground">{implemented}</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Activity className="h-4 w-4" /> Partial flows</div><p className="mt-2 text-2xl font-semibold text-foreground">{partial}</p></div>
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Boxes className="h-4 w-4" /> Planned flows</div><p className="mt-2 text-2xl font-semibold text-foreground">{planned}</p></div>
      </div>

      <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm text-foreground">
        <p className="font-semibold">Registry foundation — not yet an automatic workflow engine</p>
        <p className="mt-1 text-muted-foreground">This first version centralizes the known project-flow inventory in <code>aetherWorkflowRegistry.js</code>. The registry is currently code-managed and read-only in this screen. Database-backed editing, version history, dependency validation, impact analysis and controlled propagation are the next implementation stage; no downstream changes are applied automatically yet.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="min-w-0 rounded-xl border border-border bg-card">
          <div className="space-y-3 border-b border-border p-4">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search workflows, services or dependencies..." className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500" /></div>
            <div className="grid grid-cols-2 gap-2">
              <select value={area} onChange={(event) => setArea(event.target.value)} className="min-w-0 rounded-lg border border-border bg-background px-2 py-2 text-sm"><option value="ALL">All areas</option>{aetherWorkflowAreas.map((item) => <option key={item} value={item}>{item}</option>)}</select>
              <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-border bg-background px-2 py-2 text-sm"><option value="ALL">All statuses</option><option value="IMPLEMENTED">Implemented</option><option value="PARTIAL">Partial</option><option value="PLANNED">Planned</option></select>
            </div>
            <p className="text-xs text-muted-foreground">{visible.length} of {aetherWorkflowRegistry.length} registered flows</p>
          </div>
          <div className="max-h-[680px] divide-y divide-border overflow-y-auto">
            {visible.map((flow) => <button key={flow.id} type="button" onClick={() => setSelectedId(flow.id)} className={`block w-full px-4 py-3 text-left transition hover:bg-muted/60 ${selected?.id === flow.id ? "bg-emerald-500/5" : ""}`}>
              <div className="flex items-start justify-between gap-2"><span className="font-medium text-foreground">{flow.name}</span><span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusStyles[flow.status] || statusStyles.PLANNED}`}>{flow.status}</span></div>
              <p className="mt-1 text-xs text-muted-foreground">{flow.area} · {flow.components.length} registered components</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{flow.summary}</p>
            </button>)}
            {!visible.length && <p className="p-6 text-center text-sm text-muted-foreground">No workflows match these filters.</p>}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
          {!selected ? <p className="text-sm text-muted-foreground">Select a workflow to inspect its details.</p> : <>
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">{selected.area}</p><h2 className="mt-1 text-xl font-semibold text-foreground">{selected.name}</h2></div><span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles[selected.status] || statusStyles.PLANNED}`}>{selected.status}</span></div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{selected.summary}</p>
            <DetailList title="Registered implementation components" values={selected.components} empty="No implementation components are registered." />
            <DetailList title="Dependencies" values={selected.dependencies} />
            <DetailList title="Affected areas when this flow changes" values={selected.impacts} />
            <div className="mt-5 border-t border-border pt-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Related management pages</p><div className="flex flex-wrap gap-2">{selected.entrypoints.map((path) => <Link key={path} to={path} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground hover:border-emerald-500/50 hover:bg-muted">{path}<ArrowUpRight className="h-3 w-3" /></Link>)}</div></div>
          </>}
        </section>
      </div>
    </AdminPageContainer>
  );
}

function DetailList({ title, values, empty = "None registered." }) {
  return <div className="mt-5"><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>{values?.length ? <ul className="space-y-1.5">{values.map((value) => <li key={value} className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-foreground">{value}</li>)}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}</div>;
}
