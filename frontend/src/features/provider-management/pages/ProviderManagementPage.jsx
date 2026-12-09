import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";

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
  return <nav className="flex flex-wrap gap-2" aria-label="Provider management sections">
    <Link to="/admin/provider-management" className={`rounded-lg px-3 py-2 text-sm font-medium ${!active ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"}`}>Overview</Link>
    {sections.map((item) => <Link key={item.id} to={`/admin/provider-management/${item.id}`} className={`rounded-lg px-3 py-2 text-sm font-medium ${active === item.id ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"}`}>{item.label}</Link>)}
  </nav>;
}

function Stat({ label, value }) {
  return <div className="rounded-2xl border border-border bg-card p-4"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p></div>;
}

export default function ProviderManagementPage() {
  const { moduleId } = useParams();
  const active = sections.some((item) => item.id === moduleId) ? moduleId : "";
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [discoveryScope, setDiscoveryScope] = useState("Find reliable AI providers for chat, coding and embeddings. Include free and paid options.");
  const [preview, setPreview] = useState(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/provider-registry");
      if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Could not load provider records.");
      setProviders(result.data);
    } catch (err) {
      setError(err.message || "Could not load provider records.");
      setProviders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadProviders(); }, [loadProviders]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return providers;
    return providers.filter((item) => [item.name, item.slug, item.company, item.provider_type].some((value) => String(value || "").toLowerCase().includes(query)));
  }, [providers, search]);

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
      <PageHeader title="Provider Management" description="A simple workflow to discover, add, configure and verify AI providers." actions={<button type="button" onClick={loadProviders} disabled={loading || busy} className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50">Refresh</button>} />
      <SectionNav active={active} />
      {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}

      {!active && <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Simple provider workflow</p>
          <h2 className="mt-2 text-xl font-semibold text-foreground">One place to manage every AI provider</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Start with an AI suggestion or add a provider yourself. Then configure its models and integration, test it, and activate it only after verification.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[["01", "Discover or Add", "AI discovery or manual provider entry.", "discovery"], ["02", "Review Providers", "Keep provider details in one registry.", "providers"], ["03", "Configure", "Models, SDK, API and credentials.", "integration"], ["04", "Test & Activate", "Verify health before protected activation.", "operations"]].map(([number, title, description, target]) => <Link key={number} to={`/admin/provider-management/${target}`} className="rounded-xl border border-border bg-background p-4 transition hover:border-primary/50 hover:bg-muted/40"><span className="text-xs font-bold text-primary">{number}</span><h3 className="mt-2 font-semibold text-foreground">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{description}</p><span className="mt-3 inline-flex text-xs font-semibold text-primary">Open →</span></Link>)}
          </div>
        </section>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Registered providers" value={loading ? "—" : providers.length} />
          <Stat label="Filtered results" value={loading ? "—" : filtered.length} />
          <Stat label="Management sections" value={sections.length + 1} />
        </div>
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Provider Registry</h2><p className="text-sm text-muted-foreground">Your provider catalogue at a glance.</p></div><Link to="/admin/provider-management/providers" className="text-sm font-semibold text-primary">View providers →</Link></div>
          <div className="mt-4 flex flex-wrap gap-2">{providers.slice(0, 8).map((item) => <span key={item.id} className="rounded-full border border-border px-3 py-1.5 text-sm">{item.name}</span>)}{!loading && providers.length === 0 && <p className="text-sm text-muted-foreground">No provider records yet. Add one manually or use AI Discovery.</p>}</div>
        </section>
      </div>}

      {active === "providers" && <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Providers</h2><p className="text-sm text-muted-foreground">Add and maintain provider identity and documentation details.</p></div><button type="button" onClick={startAdd} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">+ Add Provider</button></div>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search provider name, slug or category..." className={inputClass} />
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
          {loading ? <p className="p-4 text-sm text-muted-foreground">Loading providers...</p> : filtered.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No providers found.</p> : filtered.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{item.slug} · {item.provider_type || "Unclassified"}{item.company ? " · " + item.company : ""}</p></div><button type="button" onClick={() => startEdit(item)} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted">Edit</button></div>)}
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

      {active === "models" && <section className="rounded-2xl border border-border bg-card p-5"><h2 className="font-semibold">Model Management</h2><p className="mt-1 text-sm text-muted-foreground">Models will be managed independently from provider identity. This keeps model discovery, capability metadata and model status out of the provider form.</p><div className="mt-4 rounded-xl bg-muted/50 p-4 text-sm">Next workflow: select a provider → discover models → review model capabilities → save model records.</div></section>}

      {active === "integration" && <section className="space-y-4 rounded-2xl border border-border bg-card p-5"><div><h2 className="font-semibold">Setup & Integration</h2><p className="text-sm text-muted-foreground">Keep SDK packages, API configuration, encrypted credentials and runtime adapters as separate concerns.</p></div><div className="grid gap-3 sm:grid-cols-2">{[["SDK Management","Package name, version and install status."],["API Configuration","Base URL, endpoints and authentication scheme."],["Credentials","Encrypted API keys and credential rotation."],["Runtime Adapters","Provider-specific implementation and capabilities."]].map(([title,desc]) => <div key={title} className="rounded-xl border border-border p-4"><h3 className="font-medium">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{desc}</p><span className="mt-3 inline-flex text-xs text-muted-foreground">Separate module · implementation pending</span></div>)}</div><Link to="/admin/provider-setups" className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Open existing Provider Setup scanner</Link></section>}

      {active === "operations" && <section className="space-y-4 rounded-2xl border border-border bg-card p-5"><div><h2 className="font-semibold">Testing & Health</h2><p className="text-sm text-muted-foreground">Connection, authentication and model response tests must pass before activation.</p></div><div className="grid gap-3 sm:grid-cols-3">{[["Connection Test","Verify provider API reachability."],["Model Test","Verify a model can return a valid response."],["Health Monitor","Track latency, availability, errors and quota."]].map(([title,desc]) => <div key={title} className="rounded-xl border border-border p-4"><h3 className="font-medium">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{desc}</p><span className="mt-3 inline-flex text-xs text-muted-foreground">Implementation pending</span></div>)}</div><p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Activation is a separate protected action. Discovery or adding a provider does not make it available to runtime users.</p></section>}
    </AdminPageContainer>
  );
}
