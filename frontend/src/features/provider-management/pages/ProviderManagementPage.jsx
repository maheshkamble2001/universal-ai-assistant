import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";

const statusLabel = (value) => value === "existing" ? "Existing functionality" : value === "foundation" ? "Foundation" : "Planned";

function ModuleCard({ item }) {
  return (
    <Link to={`/admin/provider-management/${item.id}`} className="group rounded-2xl border border-border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-lg font-semibold text-primary">{String(item.order).padStart(2, "0")}</span>
        <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{statusLabel(item.implementationStatus)}</span>
      </div>
      <h2 className="mt-4 font-semibold text-foreground group-hover:text-primary">{item.name}</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.description}</p>
      <span className="mt-4 inline-flex text-xs font-semibold text-primary">Open management →</span>
    </Link>
  );
}

export default function ProviderManagementPage() {
  const { moduleId } = useParams();
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const result = await apiRequest("/admin/provider-management/modules");
        if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Unable to load Provider Management modules.");
        if (active) setModules(result.data);
      } catch (requestError) {
        if (active) setError(requestError.message || "Unable to load Provider Management modules.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!moduleId) { setSelected(null); return; }
    let active = true;
    async function loadModule() {
      try {
        const result = await apiRequest("/admin/provider-management/modules/" + encodeURIComponent(moduleId));
        if (!result?.success) throw new Error(result?.message || "Module not found.");
        if (active) setSelected(result.data);
      } catch {
        if (active) setSelected(null);
      }
    }
    loadModule();
    return () => { active = false; };
  }, [moduleId]);

  const grouped = useMemo(() => ({
    existing: modules.filter((item) => item.implementationStatus === "existing"),
    foundation: modules.filter((item) => item.implementationStatus === "foundation"),
    planned: modules.filter((item) => item.implementationStatus === "planned"),
  }), [modules]);

  const inputClass = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";
  if (moduleId) {
    return (
      <AdminPageContainer>
        <PageHeader title={selected?.name || "Provider Management Module"} description={selected?.description || "Loading module details..."} actions={<Link to="/admin/provider-management" className={inputClass}>All modules</Link>} />
        {!selected ? <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">{loading ? "Loading module..." : "This module could not be found or the API is unavailable."}</div> : (
          <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs uppercase tracking-wider text-muted-foreground">Module {String(selected.order).padStart(2, "0")}</p><h2 className="mt-1 text-xl font-semibold">{selected.name}</h2></div>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{statusLabel(selected.implementationStatus)}</span>
            </div>
            <p className="text-sm text-muted-foreground">{selected.description}</p>
            {selected.id === "registry" || selected.id === "discovery" || selected.id === "manual-add" ? (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="text-sm font-medium">Existing Provider Registry workspace</p>
                <p className="mt-1 text-sm text-muted-foreground">The current registry workspace already contains provider records, AI-generated provider previews and manual provider entry. It will be separated into dedicated workflows in the next implementation phase.</p>
                <Link to="/providers" className="mt-3 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Open existing Provider Registry</Link>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4">
                <p className="font-medium">Module boundary created</p>
                <p className="mt-1 text-sm text-muted-foreground">This module has its own management entry and backend catalogue definition. Its CRUD, validation and runtime workflows will be implemented independently without mixing responsibilities with other modules.</p>
              </div>
            )}
            <Link to="/admin/provider-management" className="inline-flex text-sm font-semibold text-primary">← Back to Provider Management</Link>
          </section>
        )}
      </AdminPageContainer>
    );
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Provider Management" description="Manage provider discovery, registry, models, SDKs, API settings, credentials, adapters, setup, testing and lifecycle independently." actions={<Link to="/providers" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Open Provider Registry</Link>} />
      {error && <div role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
      {loading ? <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">Loading management modules...</div> : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {[["Total Modules", modules.length], ["Existing Workflows", grouped.existing.length], ["Planned Modules", grouped.planned.length]].map(([label, value]) => <div key={label} className="rounded-2xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></div>)}
          </div>
          {modules.length === 0 ? <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">No management modules are available.</p> : (
            <>
              {grouped.existing.length > 0 && <section><h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Existing functionality</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{grouped.existing.map((item) => <ModuleCard key={item.id} item={item} />)}</div></section>}
              {grouped.foundation.length > 0 && <section><h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Management foundation</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{grouped.foundation.map((item) => <ModuleCard key={item.id} item={item} />)}</div></section>}
              {grouped.planned.length > 0 && <section><h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Independent modules – implementation pending</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{grouped.planned.map((item) => <ModuleCard key={item.id} item={item} />)}</div></section>}
            </>
          )}
        </div>
      )}
    </AdminPageContainer>
  );
}
