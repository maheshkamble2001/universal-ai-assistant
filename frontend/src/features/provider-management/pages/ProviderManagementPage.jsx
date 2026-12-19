import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";
import ProviderModelsPanel from "../components/ProviderModelsPanel";
import ProviderIntegrationPanel from "../components/ProviderIntegrationPanel";
import ProviderHealthPanel from "../components/ProviderHealthPanel";
import MainAIStatusPanel from "../components/MainAIStatusPanel";

const sections = [
  { id: "providers", label: "Providers", description: "Browse and manually add provider records." },
  { id: "discovery", label: "AI Discovery", description: "Generate provider suggestions and review before adding." },
  { id: "models", label: "Models", description: "Manage models independently from provider details." },
  { id: "integration", label: "Setup & Integration", description: "SDK, API settings, credentials and adapters." },
  { id: "operations", label: "Testing & Health", description: "Connection tests, diagnostics and provider health." },
];

const emptyForm = { name: "", slug: "", company: "", providerType: "cloud", description: "", websiteUrl: "", documentationUrl: "" };
const inputClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

function SectionNav({ active }) {
  const primary = sections.filter((item) => ["providers", "models"].includes(item.id));
  const tools = sections.filter((item) => ["discovery", "integration", "operations"].includes(item.id));
  const linkClass = (id) => `rounded-lg px-3 py-2 text-sm font-medium transition ${active === id ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"}`;
  return <nav className="flex flex-wrap items-center gap-3" aria-label="Provider management sections">
    <Link to="/admin/provider-management" className={linkClass("")}>Overview</Link>
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/40 p-1" aria-label="Manage">
      <span className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Manage</span>
      {primary.map((item) => <Link key={item.id} to={`/admin/provider-management/${item.id}`} className={linkClass(item.id)}>{item.label}</Link>)}
    </div>
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/40 p-1" aria-label="Tools">
      <span className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Tools</span>
      {tools.map((item) => <Link key={item.id} to={`/admin/provider-management/${item.id}`} className={linkClass(item.id)}>{item.label}</Link>)}
    </div>
  </nav>;
}

function Stat({ label, value }) {
  return <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p></div>;
}

export default function ProviderManagementPage() {
  const { moduleId } = useParams();
  const active = sections.some((item) => item.id === moduleId) ? moduleId : "";
  const [providers, setProviders] = useState([]);
  const [usageSummary, setUsageSummary] = useState(null);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usageError, setUsageError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [registeringId, setRegisteringId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [providerTypeFilter, setProviderTypeFilter] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageMeta, setPageMeta] = useState({ total: 0, page: 1, limit: 20, pages: 1, hasNextPage: false, hasPreviousPage: false });
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [discoveryScope, setDiscoveryScope] = useState("Find reliable AI providers for chat, coding and embeddings. Include free and paid options.");
  const [preview, setPreview] = useState(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", search, providerType: providerTypeFilter, lifecycleStatus: lifecycleFilter });
      const result = await apiRequest("/provider-registry?" + params.toString());
      if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Could not load provider records.");
      setProviders(result.data);
      setPageMeta(result.meta || { total: result.data.length, page, limit: 20, pages: 1 });
    } catch (err) {
      setError(err.message || "Could not load provider records.");
      setProviders([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, providerTypeFilter, lifecycleFilter]);

  const loadUsage = useCallback(async () => {
    setUsageLoading(true);
    setUsageError("");
    try {
      const result = await apiRequest("/admin/provider-management/usage?days=30");
      if (!result?.success || !result.data) throw new Error(result?.message || "Could not load provider usage.");
      setUsageSummary(result.data);
    } catch (err) {
      setUsageError(err.message || "Could not load provider usage.");
      setUsageSummary(null);
    } finally {
      setUsageLoading(false);
    }
  }, []);

  useEffect(() => { loadProviders(); }, [loadProviders]);
  useEffect(() => { loadUsage(); }, [loadUsage]);

  const filtered = providers;

  function startAdd() {
    setEditingId("");
    setForm(emptyForm);
    setShowForm(true);
    setNotice("");
  }

  function startEdit(provider) {
    setEditingId(provider.id);
    setForm({
      name: provider.name || "", slug: provider.slug || "", company: provider.company || "",
      providerType: provider.provider_type || "cloud", description: provider.description || "",
      websiteUrl: provider.website_url || "", documentationUrl: provider.documentation_url || "",
    });
    setShowForm(true);
    setNotice("");
  }

  async function saveProvider(event) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const result = await apiRequest(editingId ? "/provider-registry/" + encodeURIComponent(editingId) : "/provider-registry", {
        method: editingId ? "PATCH" : "POST",
        body: form,
      });
      if (!result?.success) throw new Error(result?.message || "Could not save provider.");
      setShowForm(false);
      setEditingId("");
      setForm(emptyForm);
      setNotice(editingId ? "Provider updated." : "Provider added.");
      await loadProviders();
    } catch (err) {
      setError(err.message || "Could not save provider.");
    } finally {
      setBusy(false);
    }
  }

  async function registerManagedProvider(provider) {
    setRegisteringId(provider.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(provider.id) + "/register-managed", { method: "POST", body: {} });
      if (!result?.success) throw new Error(result?.message || "Could not register this managed provider.");
      setNotice(result.message || "Provider registered as disabled in Managed AI Providers.");
      await loadProviders();
    } catch (err) {
      setError(err.message || "Could not register this managed provider.");
    } finally {
      setRegisteringId("");
    }
  }

  async function discoverProviders() {
    setBusy(true);
    setError("");
    setNotice("");
    setPreview(null);
    try {
      const result = await apiRequest("/provider-registry/regenerate/preview", { method: "POST", body: { scope: discoveryScope } });
      if (!result?.success) throw new Error(result?.message || "AI discovery could not generate suggestions.");
      setPreview(result.data);
      setNotice("Suggestions generated. Review them before applying.");
    } catch (err) {
      setError(err.message || "AI discovery failed.");
    } finally {
      setBusy(false);
    }
  }

  async function applyDiscovery() {
    if (!preview?.id) return;
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest("/provider-registry/regenerate/" + encodeURIComponent(preview.id) + "/apply", { method: "POST", body: {} });
      if (!result?.success) throw new Error(result?.message || "Could not add generated providers.");
      setPreview(null);
      setNotice("Reviewed provider suggestions have been added to the registry.");
      await loadProviders();
    } catch (err) {
      setError(err.message || "Could not apply suggestions.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Provider Management" description="A simple workflow to discover, add, configure and verify AI providers." actions={<button type="button" onClick={() => { loadProviders(); loadUsage(); }} disabled={loading || busy || usageLoading} className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50">Refresh</button>} />
      <SectionNav active={active} />
      {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}

      {!active && <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Simple provider workflow</p>
          <h2 className="mt-2 text-xl font-semibold text-foreground">One place to manage every AI provider</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Start with an AI suggestion or add a provider yourself. Then configure its models and integration, test it, and activate it only after verification.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[["Providers", "Add, review and maintain provider records.", "providers"], ["Models", "Manage model availability, capabilities and utilities.", "models"], ["Setup & testing", "Configure integrations, verify connections and health.", "integration"]].map(([title, description, target]) => <Link key={target} to={`/admin/provider-management/${target}`} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-4 transition hover:border-primary/50 hover:bg-muted/40"><div><h3 className="font-semibold text-foreground">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{description}</p></div><span className="text-primary">→</span></Link>)}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">AI Discovery is available from Tools when you need provider suggestions.</p>
        </section>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Registered providers" value={loading ? "—" : pageMeta.total} />
          <Stat label="Current page results" value={loading ? "—" : filtered.length} />
          <Stat label="Management sections" value={sections.length + 1} />
        </div>
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold">AI Usage & Estimated Cost</h2><p className="text-sm text-muted-foreground">Provider usage for the last 30 days, aggregated from runtime telemetry.</p></div>
            <button type="button" onClick={loadUsage} disabled={usageLoading} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">{usageLoading ? "Refreshing…" : "Refresh usage"}</button>
          </div>
          {usageError && <p role="alert" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800">{usageError}</p>}
          {usageLoading && !usageSummary ? <p className="text-sm text-muted-foreground">Loading usage summary…</p> : usageSummary?.available ? <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Requests" value={Number(usageSummary.totals?.requests || 0).toLocaleString()} />
              <Stat label="Input tokens" value={Number(usageSummary.totals?.inputTokens || 0).toLocaleString()} />
              <Stat label="Output tokens" value={Number(usageSummary.totals?.outputTokens || 0).toLocaleString()} />
              <Stat label="Estimated API cost (USD)" value={usageSummary.totals?.estimatedCostUsd == null ? "Unavailable" : "$" + Number(usageSummary.totals.estimatedCostUsd).toFixed(6)} />
            </div>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-3 py-2">Provider</th><th className="px-3 py-2">Model</th><th className="px-3 py-2 text-right">Requests</th><th className="px-3 py-2 text-right">Input tokens</th><th className="px-3 py-2 text-right">Output tokens</th><th className="px-3 py-2 text-right">Estimated cost</th></tr></thead>
                <tbody>{(usageSummary.providers || []).flatMap((provider) => (provider.models || []).map((model) => <tr key={provider.providerId + ":" + model.modelKey} className="border-t border-border"><td className="px-3 py-2 font-medium">{provider.providerId}</td><td className="px-3 py-2">{model.modelKey}</td><td className="px-3 py-2 text-right tabular-nums">{Number(model.requests || 0).toLocaleString()}</td><td className="px-3 py-2 text-right tabular-nums">{Number(model.inputTokens || 0).toLocaleString()}</td><td className="px-3 py-2 text-right tabular-nums">{Number(model.outputTokens || 0).toLocaleString()}</td><td className="px-3 py-2 text-right tabular-nums">{model.estimatedCostUsd == null ? "Pricing unavailable" : "$" + Number(model.estimatedCostUsd).toFixed(6)}</td></tr>))}</tbody>
              </table>
              {(usageSummary.providers || []).length === 0 && <p className="p-4 text-sm text-muted-foreground">No provider usage has been recorded in this period.</p>}
            </div>
            <p className="text-xs text-muted-foreground">Cost is an estimate based on configured model token rates. It may exclude caching, batch discounts, tool charges, taxes and provider-specific adjustments. Models without configured prices show “Pricing unavailable”, not a guessed cost.</p>
          </> : <p className="text-sm text-muted-foreground">Usage telemetry is unavailable. Check the Redis connection and provider usage telemetry configuration.</p>}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Provider Registry</h2><p className="text-sm text-muted-foreground">Your provider catalogue at a glance.</p></div><Link to="/admin/provider-management/providers" className="text-sm font-semibold text-primary">View providers →</Link></div>
          <div className="mt-4 flex flex-wrap gap-2">{providers.slice(0, 8).map((item) => <span key={item.id} className="rounded-full border border-border px-3 py-1.5 text-sm">{item.name}</span>)}{!loading && providers.length === 0 && <p className="text-sm text-muted-foreground">No provider records yet. Add one manually or use AI Discovery.</p>}</div>
        </section>
      </div>}

      {active === "providers" && <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Providers</h2><p className="text-sm text-muted-foreground">Add and maintain provider identity and documentation details.</p></div><button type="button" onClick={startAdd} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">+ Add Provider</button></div>
        <div className="grid gap-2 sm:grid-cols-3">
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search provider name, slug or category..." className={inputClass} />
          <select value={providerTypeFilter} onChange={(event) => { setProviderTypeFilter(event.target.value); setPage(1); }} className={inputClass} aria-label="Filter provider type"><option value="">All provider types</option><option value="cloud">Cloud</option><option value="local">Local</option><option value="inference">Inference</option><option value="aggregator">Aggregator</option><option value="other">Other</option></select>
          <select value={lifecycleFilter} onChange={(event) => { setLifecycleFilter(event.target.value); setPage(1); }} className={inputClass} aria-label="Filter lifecycle status"><option value="">All lifecycle states</option><option value="REVIEW">Review</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select>
        </div>
        {showForm && <form onSubmit={saveProvider} className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2">
          <h3 className="font-semibold sm:col-span-2">{editingId ? "Edit provider" : "Add provider manually"}</h3>
          <label className="space-y-1 text-sm">Provider name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm((old) => ({...old,name:e.target.value}))} className={inputClass} placeholder="e.g. Gemini" /></label>
          <label className="space-y-1 text-sm">Unique slug<input required pattern="[a-z0-9-]+" value={form.slug} onChange={(e) => setForm((old) => ({...old,slug:e.target.value}))} className={inputClass} placeholder="google-gemini" /></label>
          <label className="space-y-1 text-sm">Company<input value={form.company} onChange={(e) => setForm((old) => ({...old,company:e.target.value}))} className={inputClass} placeholder="Google" /></label>
          <label className="space-y-1 text-sm">Provider type<select value={form.providerType} onChange={(e) => setForm((old) => ({...old,providerType:e.target.value}))} className={inputClass}><option value="cloud">Cloud</option><option value="local">Local</option><option value="inference">Inference</option><option value="aggregator">Aggregator</option><option value="other">Other</option></select></label>
          <label className="space-y-1 text-sm sm:col-span-2">Description<textarea rows={2} value={form.description} onChange={(e) => setForm((old) => ({...old,description:e.target.value}))} className={inputClass} placeholder="What does this provider offer?" /></label>
          <label className="space-y-1 text-sm">Website URL<input type="url" value={form.websiteUrl} onChange={(e) => setForm((old) => ({...old,websiteUrl:e.target.value}))} className={inputClass} placeholder="https://..." /></label>
          <label className="space-y-1 text-sm">Documentation URL<input type="url" value={form.documentationUrl} onChange={(e) => setForm((old) => ({...old,documentationUrl:e.target.value}))} className={inputClass} placeholder="https://..." /></label>
          <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Saving..." : "Save provider"}</button><button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button></div>
        </form>}
        <div className="divide-y divide-border rounded-xl border border-border">
          {loading ? <p className="p-4 text-sm text-muted-foreground">Loading providers...</p> : filtered.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No providers found.</p> : filtered.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{item.slug} · {item.provider_type || "Unclassified"}{item.company ? " · " + item.company : ""}</p><div className="mt-1 flex flex-wrap gap-1.5"><span className="rounded-md bg-muted px-2 py-0.5 text-[11px]">{item.lifecycle_status || "UNKNOWN"}</span><span className="rounded-md bg-muted px-2 py-0.5 text-[11px]">Source: {item.source_verification_status || "UNVERIFIED"}</span><span className="rounded-md bg-muted px-2 py-0.5 text-[11px]">Runtime: {item.runtimeAdapter?.status || "NOT_CHECKED"}</span>{item.legacy_provider_id != null && <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700">Managed ID: {item.legacy_provider_id}</span>}</div></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => startEdit(item)} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">Edit</button>{item.legacy_provider_id == null && item.runtimeAdapter?.status === "ADAPTER_INSTALLED" && <button type="button" onClick={() => registerManagedProvider(item)} disabled={Boolean(registeringId)} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{registeringId === item.id ? "Registering..." : "Register as Managed"}</button>}</div></div>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">Showing {pageMeta.total === 0 ? 0 : (page - 1) * pageMeta.limit + 1}–{Math.min(page * pageMeta.limit, pageMeta.total)} of {pageMeta.total} providers</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={!pageMeta.hasPreviousPage || loading} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Previous</button>
            <span className="px-2 py-2 text-muted-foreground">Page {pageMeta.page || page} / {pageMeta.pages || 1}</span>
            <button type="button" onClick={() => setPage((value) => value + 1)} disabled={!pageMeta.hasNextPage || loading} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Next</button>
          </div>
        </div>
      </section>}

      {active === "discovery" && <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div><h2 className="font-semibold">AI Provider Discovery</h2><p className="text-sm text-muted-foreground">AI creates a reviewable proposal. It never activates a provider automatically.</p></div>
        <label className="block space-y-1 text-sm">What should AI discover?<textarea rows={3} maxLength={500} value={discoveryScope} onChange={(e) => setDiscoveryScope(e.target.value)} className={inputClass} /></label>
        <button type="button" onClick={discoverProviders} disabled={busy || !discoveryScope.trim()} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Generating..." : "Generate provider suggestions"}</button>
        {preview && <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4"><div><h3 className="font-semibold">Review generated providers</h3><p className="text-xs text-muted-foreground">Source: {preview.discovery?.source || "AI"} · Verification: {preview.discovery?.sourceVerificationStatus || "UNVERIFIED"}</p></div>
          {["add","update","keep"].map((key) => <div key={key}><p className="text-sm font-semibold capitalize">{key} ({preview[key]?.length || 0})</p><ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">{(preview[key] || []).map((item,index) => <li key={item.slug || item.id || index}>{item.name || item.slug}</li>)}</ul></div>)}
          <div className="flex flex-wrap gap-2"><button type="button" onClick={applyDiscovery} disabled={busy || !(preview.add?.length || preview.update?.length)} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">Apply reviewed suggestions</button><button type="button" onClick={() => setPreview(null)} className="rounded-lg border border-border px-4 py-2 text-sm">Discard preview</button></div>
        </div>}
      </section>}

      {active === "models" && <ProviderModelsPanel />}

      {active === "integration" && <div className="space-y-5"><MainAIStatusPanel /><ProviderIntegrationPanel /></div>}

      {active === "operations" && <ProviderHealthPanel />}
    </AdminPageContainer>
  );
}
