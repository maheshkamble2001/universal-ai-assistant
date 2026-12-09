import { useCallback, useEffect, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";
import ProviderIntelligencePanel from "../components/ProviderIntelligencePanel.jsx";

const emptyProvider = { name: "", slug: "", company: "", providerType: "cloud", description: "", websiteUrl: "", documentationUrl: "" };
const emptyVersion = { versionType: "API", versionKey: "", displayName: "", documentationUrl: "", sourceUrl: "", setup: "{}", configuration: "{}", compatibility: "{}" };

function Notice({ notice }) {
  if (!notice) return null;
  return <div role="status" className={`rounded-xl border p-3 text-sm ${notice.type === "error" ? "border-red-500/30 bg-red-500/10 text-red-700" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"}`}>{notice.message}</div>;
}

function parseObject(value, label) {
  try {
    const parsed = JSON.parse(value || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new Error(label + " must be a valid JSON object.");
  }
}

export default function ProviderRegistryPage() {
  const [providers, setProviders] = useState([]);
  const [providerSearch, setProviderSearch] = useState("");
  const [providerPage, setProviderPage] = useState(1);
  const [providerPageSize, setProviderPageSize] = useState(10);
  const [versionSearch, setVersionSearch] = useState("");
  const [versionPage, setVersionPage] = useState(1);
  const [versionPageSize, setVersionPageSize] = useState(10);
  const [selectedId, setSelectedId] = useState("");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [providerForm, setProviderForm] = useState(emptyProvider);
  const [editingProvider, setEditingProvider] = useState(false);
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [versionForm, setVersionForm] = useState(emptyVersion);
  const [editingVersionId, setEditingVersionId] = useState("");
  const [showVersionForm, setShowVersionForm] = useState(false);
  const [regenerationScope, setRegenerationScope] = useState("general-purpose AI providers");
  const [versionGenerationInstructions, setVersionGenerationInstructions] = useState("");
  const [preview, setPreview] = useState(null);
  const [versionPreview, setVersionPreview] = useState(null);

  const loadProviders = useCallback(async (preferredId) => {
    setLoading(true);
    try {
      const result = await apiRequest("/provider-registry");
      if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Unable to load Provider Registry.");
      setProviders(result.data);
      const nextId = preferredId || selectedId;
      const chosen = result.data.find((item) => item.id === nextId) || result.data[0] || null;
      setSelectedId(chosen?.id || "");
      if (chosen) {
        const detail = await apiRequest("/provider-registry/" + encodeURIComponent(chosen.id));
        setSelected(detail?.data || chosen);
      } else setSelected(null);
    } catch (error) {
      setNotice({ type: "error", message: error.message || "Unable to load Provider Registry." });
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => { loadProviders(); }, [loadProviders]);

  async function selectProvider(id) {
    setSelectedId(id);
    setVersionSearch("");
    setVersionPage(1);
    setNotice(null);
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(id));
      if (!result?.success) throw new Error(result?.message || "Unable to load Provider.");
      setSelected(result.data);
      setShowVersionForm(false);
      setEditingVersionId("");
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    }
  }

  function beginProviderEdit() {
    setProviderForm({
      name: selected.name || "", slug: selected.slug || "", company: selected.company || "",
      providerType: selected.provider_type || "cloud", description: selected.description || "",
      websiteUrl: selected.website_url || "", documentationUrl: selected.documentation_url || "",
    });
    setEditingProvider(true);
    setShowProviderForm(true);
  }

  async function saveProvider(event) {
    event.preventDefault();
    setBusy(true); setNotice(null);
    try {
      const result = await apiRequest(editingProvider ? "/provider-registry/" + encodeURIComponent(selected.id) : "/provider-registry", {
        method: editingProvider ? "PATCH" : "POST", body: providerForm,
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save Provider.");
      setShowProviderForm(false); setEditingProvider(false); setProviderForm(emptyProvider);
      setNotice({ type: "success", message: result.message || "Provider saved." });
      await loadProviders(result.data?.id);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally { setBusy(false); }
  }

  async function removeProvider() {
    if (!selected || !window.confirm("Delete this personal Provider from your Registry? Referenced Providers cannot be deleted.")) return;
    setBusy(true);
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(selected.id), { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to delete Provider.");
      setNotice({ type: "success", message: "Provider removed from your personal Registry." });
      setSelectedId(""); setSelected(null); await loadProviders("");
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  function beginVersionEdit(version) {
    setVersionForm({
      versionType: version.version_type, versionKey: version.version_key, displayName: version.display_name,
      documentationUrl: version.documentation_url || "", sourceUrl: version.source_url || "",
      setup: JSON.stringify(version.setup ?? JSON.parse(version.setup_json || "{}"), null, 2),
      configuration: JSON.stringify(version.configuration ?? JSON.parse(version.configuration_json || "{}"), null, 2),
      compatibility: JSON.stringify(version.compatibility ?? JSON.parse(version.compatibility_json || "{}"), null, 2),
    });
    setEditingVersionId(version.id); setShowVersionForm(true);
  }

  async function saveVersion(event) {
    event.preventDefault();
    setBusy(true); setNotice(null);
    try {
      const body = {
        ...versionForm,
        setup: parseObject(versionForm.setup, "Setup"),
        configuration: parseObject(versionForm.configuration, "Configuration"),
        compatibility: parseObject(versionForm.compatibility, "Compatibility"),
      };
      const endpoint = "/provider-registry/" + encodeURIComponent(selected.id) + "/versions";
      const result = await apiRequest(editingVersionId ? endpoint + "/" + encodeURIComponent(editingVersionId) : endpoint, {
        method: editingVersionId ? "PATCH" : "POST", body,
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save Version.");
      setShowVersionForm(false); setEditingVersionId(""); setVersionForm(emptyVersion);
      setNotice({ type: "success", message: result.message || "Version saved." });
      await selectProvider(selected.id);
      await loadProviders(selected.id);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function removeVersion(version) {
    if (!window.confirm("Remove this Version? Referenced Versions cannot be deleted.")) return;
    setBusy(true);
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(selected.id) + "/versions/" + encodeURIComponent(version.id), { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to delete Version.");
      setNotice({ type: "success", message: "Version removed." });
      await selectProvider(selected.id); await loadProviders(selected.id);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function regenerate() {
    setBusy(true); setNotice(null); setPreview(null);
    try {
      const result = await apiRequest("/provider-registry/regenerate/preview", {
        method: "POST", body: { scope: regenerationScope },
      });
      if (!result?.success) throw new Error(result?.message || "AI regeneration failed.");
      setPreview(result.data);
      setNotice({ type: "success", message: "Provider names are ready for review. No registry changes have been made yet." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function generateModelVersions() {
    if (!selected?.id || !selected.canGenerateVersions) return;
    setBusy(true); setNotice(null); setVersionPreview(null);
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(selected.id) + "/versions/generate-preview", {
        method: "POST", body: { generationInstructions: versionGenerationInstructions },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to generate model versions.");
      setVersionPreview(result.data);
      setNotice({ type: "success", message: "Model versions generated for review. No registry changes have been made." });
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function applyGeneratedVersions() {
    if (!versionPreview?.versions?.length || !selected?.id) return;
    if (!window.confirm("Apply the displayed model versions to this Provider catalogue? Existing versions will be retained.")) return;
    setBusy(true);
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(selected.id) + "/versions/apply-generated", {
        method: "POST", body: { versions: versionPreview.versions },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to apply generated model versions.");
      setVersionPreview(null);
      setNotice({ type: "success", message: result.message || "Generated model versions added." });
      await selectProvider(selected.id);
      await loadProviders(selected.id);
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  async function applyPreview() {
    if (!preview?.id || !window.confirm("Apply only the displayed additions and updates? Existing missing Providers will be retained; nothing will be deleted.")) return;
    setBusy(true);
    try {
      const result = await apiRequest("/provider-registry/regenerate/" + encodeURIComponent(preview.id) + "/apply", { method: "POST", body: {} });
      if (!result?.success) throw new Error(result?.message || "Unable to apply regeneration.");
      setPreview(null); setNotice({ type: "success", message: result.message || "Registry updated." });
      await loadProviders();
    } catch (error) { setNotice({ type: "error", message: error.message }); }
    finally { setBusy(false); }
  }

  const inputClass = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";
  const versions = selected?.versions || [];
  const normalizedVersionSearch = versionSearch.trim().toLowerCase();
  const filteredVersions = versions.filter((version) => {
    if (!normalizedVersionSearch) return true;
    return [version.display_name, version.version_key, version.version_type, version.availability_status, version.running_status, version.configuration?.pricingType, version.source_verification_status]
      .some((value) => String(value || "").toLowerCase().includes(normalizedVersionSearch));
  });
  const versionTotalPages = Math.max(1, Math.ceil(filteredVersions.length / versionPageSize));
  const currentVersionPage = Math.min(versionPage, versionTotalPages);
  const versionStartIndex = (currentVersionPage - 1) * versionPageSize;
  const paginatedVersions = filteredVersions.slice(versionStartIndex, versionStartIndex + versionPageSize);
  const normalizedProviderSearch = providerSearch.trim().toLowerCase();
  const filteredProviders = providers.filter((provider) => {
    if (!normalizedProviderSearch) return true;
    return [provider.name, provider.slug, provider.company, provider.scope, provider.provider_type]
      .some((value) => String(value || "").toLowerCase().includes(normalizedProviderSearch));
  });
  const providerTotalPages = Math.max(1, Math.ceil(filteredProviders.length / providerPageSize));
  const currentProviderPage = Math.min(providerPage, providerTotalPages);
  const providerStartIndex = (currentProviderPage - 1) * providerPageSize;
  const paginatedProviders = filteredProviders.slice(providerStartIndex, providerStartIndex + providerPageSize);

  return (
    <AdminPageContainer>
      <PageHeader title="Provider Registry" description="Manage personal Provider records and inspect shared runtime Provider references. Runtime credentials and activation remain separate." actions={
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setEditingProvider(false); setProviderForm(emptyProvider); setShowProviderForm(true); }} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white">Add Provider</button>
          <button type="button" onClick={() => loadProviders()} disabled={loading || busy} className="rounded-lg border border-border px-4 py-2 text-sm">Refresh</button>
        </div>
      } />
      <Notice notice={notice} />
      <ProviderIntelligencePanel />

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 text-sm font-medium">What Providers should AI find?
            <textarea className={inputClass + " mt-1"} value={regenerationScope} onChange={(e) => setRegenerationScope(e.target.value)} maxLength={500} rows={2} placeholder="Example: Free AI providers for text generation and coding, excluding image-only providers." />
          </label>
          <button type="button" disabled={busy} onClick={regenerate} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Working..." : "Generate Providers"}</button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">AI generates Provider names only. It does not generate models, API details, URLs, setup instructions, or credentials. Review the names before applying; no Provider is activated.</p>
      </section>

      {preview && <section className="space-y-3 rounded-2xl border border-amber-500/40 bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-semibold">Generated Provider Names Preview</h2><p className="text-xs text-muted-foreground">Source: {preview.discovery?.source || "AI"} · Verification: {preview.discovery?.sourceVerificationStatus || "UNVERIFIED"}</p></div>
          <button type="button" disabled={busy} onClick={applyPreview} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Apply Provider Names</button>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {Object.entries(preview.summary || {}).map(([key, value]) => <div key={key} className="rounded-lg bg-muted p-3"><p className="text-xs uppercase text-muted-foreground">{key}</p><p className="text-2xl font-semibold">{value}</p></div>)}
        </div>
        {["add", "update", "keep"].map((key) => <div key={key}><h3 className="mb-1 text-sm font-semibold capitalize">{key} ({preview[key]?.length || 0})</h3><ul className="list-disc pl-5 text-sm text-muted-foreground">{(preview[key] || []).map((item, index) => <li key={item.slug || item.id || index}>{item.name || item.slug} {item.reason ? "— " + item.reason : ""}</li>)}</ul></div>)}
        {(preview.warnings || []).map((warning) => <p key={warning} className="text-xs text-amber-700">{warning}</p>)}
      </section>}

      <div className="grid gap-4 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,2fr)]">
        <section className="rounded-2xl border border-border bg-card p-3">
          <h2 className="mb-3 font-semibold">1. Provider List ({filteredProviders.length} of {providers.length})</h2>
          <input
            type="search"
            value={providerSearch}
            onChange={(event) => { setProviderSearch(event.target.value); setProviderPage(1); }}
            placeholder="Search providers..."
            aria-label="Search providers"
            className={inputClass + " mb-3"}
          />
          {loading ? <p className="p-3 text-sm text-muted-foreground">Loading Providers...</p> : providers.length === 0 ? <p className="p-3 text-sm text-muted-foreground">No Providers yet. Add a personal Provider or generate a preview.</p> : filteredProviders.length === 0 ? <p className="p-3 text-sm text-muted-foreground">No Providers match your search.</p> : <>
            <div className="space-y-2">{paginatedProviders.map((provider) => <button key={provider.id} type="button" onClick={() => selectProvider(provider.id)} className={`w-full rounded-xl border p-3 text-left ${selectedId === provider.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}><div className="flex items-center justify-between gap-2"><span className="font-medium">{provider.name}</span><span className="flex flex-wrap items-center justify-end gap-1"><span className={`rounded-full px-2 py-0.5 text-[10px] ${provider.integration_status === "INTEGRATED" ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{provider.integration_status === "INTEGRATED" ? "Integrated" : "Not Integrated"}</span><span className="rounded-full bg-muted px-2 py-0.5 text-[10px]">{provider.scope}</span></span></div><p className="mt-1 text-xs text-muted-foreground">{provider.slug} · {provider.version_count} versions</p><p className="mt-1 text-xs text-muted-foreground">{provider.active_reference_count} active references</p></button>)}</div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Rows per page
                <select value={providerPageSize} onChange={(event) => { setProviderPageSize(Number(event.target.value)); setProviderPage(1); }} className="rounded-lg border border-border bg-background px-2 py-1 text-foreground" aria-label="Providers per page">
                  <option value={1}>1</option><option value={2}>2</option><option value={3}>3</option><option value={4}>4</option><option value={5}>5</option><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
                </select>
              </label>
              <span className="text-xs text-muted-foreground">{providerStartIndex + 1}–{Math.min(providerStartIndex + providerPageSize, filteredProviders.length)} of {filteredProviders.length}</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setProviderPage((page) => Math.max(1, page - 1))} disabled={currentProviderPage <= 1} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                <span className="min-w-16 text-center text-xs text-muted-foreground">Page {currentProviderPage} / {providerTotalPages}</span>
                <button type="button" onClick={() => setProviderPage((page) => Math.min(providerTotalPages, page + 1))} disabled={currentProviderPage >= providerTotalPages} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">Next</button>
              </div>
            </div>
          </>}
        </section>

        <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
          {!selected ? <p className="text-sm text-muted-foreground">Select a Provider to view its Versions.</p> : <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="text-xl font-semibold">{selected.name}</h2><p className="text-xs text-muted-foreground">{selected.scope} · {selected.provider_type} · {selected.lifecycle_status}</p><p className={`mt-1 inline-flex rounded-full px-2 py-1 text-xs ${selected.integration_status === "INTEGRATED" ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>Project setup: {selected.integration_status === "INTEGRATED" ? "Integrated" : "Not Integrated"}</p><p className="mt-2 text-sm text-muted-foreground">{selected.description || "No description."}</p></div>
              {selected.canManage && <div className="flex gap-2"><button type="button" onClick={beginProviderEdit} className="rounded-lg border border-border px-3 py-2 text-sm">Edit</button><button type="button" onClick={removeProvider} disabled={busy} className="rounded-lg border border-red-500/40 px-3 py-2 text-sm text-red-600">Delete</button></div>}
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2"><p>Website: {selected.website_url || "—"}</p><p>Documentation: {selected.documentation_url || "—"}</p><p>Source verification: {selected.source_verification_status}</p><p>Legacy runtime reference: {selected.legacy_provider_id ?? "None"}</p></div>
            <div className="space-y-2 border-t border-border pt-3">
              <h3 className="font-semibold">2. Version List ({versions.length})</h3>
              {selected.canGenerateVersions && <label className="block text-sm font-medium">What Versions should AI find? (Optional)
                <textarea className={inputClass + " mt-1"} value={versionGenerationInstructions} onChange={(event) => setVersionGenerationInstructions(event.target.value)} maxLength={500} rows={2} placeholder="Example: Find only latest stable text-generation models, include free and paid options, exclude preview and deprecated models." />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">{versionGenerationInstructions.length}/500 characters</span>
              </label>}
              <div className="flex flex-wrap items-center justify-between gap-2">

              {selected.canGenerateVersions && <div className="flex flex-wrap gap-2">
                <button type="button" onClick={generateModelVersions} disabled={busy} className="rounded-lg border border-primary px-3 py-2 text-sm font-medium text-primary disabled:opacity-50">{busy ? "Generating..." : "Generate AI Versions"}</button>
                <button type="button" onClick={() => { setEditingVersionId(""); setVersionForm(emptyVersion); setShowVersionForm(true); }} className="rounded-lg bg-primary px-3 py-2 text-sm text-white">Add Version</button>
              </div>}
              </div>
            </div>
            {versionPreview && versionPreview.providerId === selected.id && <div className="space-y-3 rounded-xl border border-amber-500/40 bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h4 className="font-semibold">Generated AI Versions Preview</h4><p className="text-xs text-muted-foreground">{versionPreview.providerName} · {versionPreview.discovery?.sourceVerificationStatus || "UNVERIFIED"} · Not live-verified · {selected.scope === "SHARED" ? "Shared catalogue (Master Admin)" : "Personal catalogue"}</p></div>
                <button type="button" disabled={busy || !versionPreview.versions?.length} onClick={applyGeneratedVersions} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Apply Versions</button>
              </div>
              {versionPreview.versions?.length ? <div className="space-y-2">{versionPreview.versions.map((item) => <div key={item.versionKey} className="rounded-lg border border-border bg-card p-3">
                <p className="font-medium">{item.displayName}</p><p className="text-xs text-muted-foreground">{item.versionKey}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-muted px-2 py-1">Availability: {item.availabilityStatus}</span><span className="rounded-full bg-muted px-2 py-1">Pricing: {item.pricingType.replaceAll("_", " + ")}</span></div>
              </div>)}</div> : <p className="text-sm text-muted-foreground">No new model versions were returned. Existing versions were excluded.</p>}
              <p className="text-xs text-amber-700">AI-generated catalogue data is unverified. Availability and Free/Paid classification must be checked against the Provider's official pricing and model documentation. This does not test your API key or activate a model.</p>
            </div>}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">Registered Versions ({filteredVersions.length} of {versions.length})</h4>
                <label className="text-xs text-muted-foreground">Rows per page{" "}
                  <select value={versionPageSize} onChange={(event) => { setVersionPageSize(Number(event.target.value)); setVersionPage(1); }} className="ml-1 rounded-lg border border-border bg-background px-2 py-1 text-foreground" aria-label="Versions per page">
                    <option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
                  </select>
                </label>
              </div>
              <input type="search" value={versionSearch} onChange={(event) => { setVersionSearch(event.target.value); setVersionPage(1); }} placeholder="Search versions by name, ID, type, availability or pricing..." aria-label="Search versions" className={inputClass} />
              {versions.length === 0 ? <p className="text-sm text-muted-foreground">No API or Model Versions registered.</p> : filteredVersions.length === 0 ? <p className="text-sm text-muted-foreground">No Versions match your search.</p> : <>
                <div className="space-y-2">{paginatedVersions.map((version) => {
                  const detailsPath = (window.location.pathname.startsWith("/admin") ? "/admin/ai-providers/" : "/providers/") + encodeURIComponent(selected.id) + "/versions/" + encodeURIComponent(version.id);
                  return <div key={version.id} className="group rounded-xl border border-border p-3 transition-colors hover:border-primary/60 hover:bg-muted/20">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button type="button" onClick={() => window.location.assign(detailsPath)} className="min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-primary">
                        <span className="flex items-center gap-2 font-medium text-foreground group-hover:text-primary">{version.display_name}<span aria-hidden="true" className="text-primary">↗</span></span>
                        <p className="text-xs text-muted-foreground">{version.version_type} · {version.version_key}</p>
                        <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] ${version.integration_status === "INTEGRATED" ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{version.integration_status === "INTEGRATED" ? "Integrated" : "Not Integrated"}</span>
                        <span className="ml-2 text-[11px] text-primary">Open full details</span>
                      </button>
                      {selected.canManage && <div className="flex gap-2"><button type="button" onClick={() => beginVersionEdit(version)} className="rounded border border-border px-2 py-1 text-xs">Edit</button><button type="button" onClick={() => removeVersion(version)} disabled={busy} className="rounded border border-red-500/40 px-2 py-1 text-xs text-red-600">Delete</button></div>}
                    </div><div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><p>Availability: {version.availability_status}</p><p>Pricing: {version.configuration?.pricingType ? version.configuration.pricingType.replaceAll("_", " + ") : "Not specified"}</p><p>Running: {version.running_status}</p><p>Documentation: {version.documentation_url || "—"}</p><p>Source verification: {version.source_verification_status}</p></div><details className="mt-3 rounded-lg bg-muted/50 p-3"><summary className="cursor-pointer text-xs font-medium">View Setup, Configuration & Compatibility</summary><div className="mt-3 grid gap-3 md:grid-cols-3">{[["Setup",version.setup_json],["Configuration",version.configuration_json],["Compatibility",version.compatibility_json]].map(([label,value])=><div key={label}><p className="mb-1 text-xs font-semibold">{label}</p><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-2 text-[11px]">{value || "{}"}</pre></div>)}</div></details></div>;
                })}</div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-xs text-muted-foreground">{versionStartIndex + 1}–{Math.min(versionStartIndex + versionPageSize, filteredVersions.length)} of {filteredVersions.length}</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setVersionPage((page) => Math.max(1, page - 1))} disabled={currentVersionPage <= 1} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                    <span className="min-w-16 text-center text-xs text-muted-foreground">Page {currentVersionPage} / {versionTotalPages}</span>
                    <button type="button" onClick={() => setVersionPage((page) => Math.min(versionTotalPages, page + 1))} disabled={currentVersionPage >= versionTotalPages} className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">Next</button>
                  </div>
                </div>
              </>}
            </div>
          </>}
        </section>
      </div>

      {showProviderForm && <form onSubmit={saveProvider} className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="font-semibold">{editingProvider ? "Update Personal Provider" : "Add Personal Provider"}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ["name","Provider Name"],["slug","Unique Slug"],["company","Company"],["providerType","Provider Type"],["websiteUrl","Website URL"],["documentationUrl","Documentation URL"],
          ].map(([key,label]) => <label key={key} className="text-sm">{label}<input className={inputClass+" mt-1"} value={providerForm[key]} onChange={(e)=>setProviderForm((v)=>({...v,[key]:e.target.value}))} required={key==="name"} /></label>)}
          <label className="text-sm md:col-span-2">Description<textarea className={inputClass+" mt-1"} rows={2} value={providerForm.description} onChange={(e)=>setProviderForm((v)=>({...v,description:e.target.value}))}/></label>
        </div>
        <div className="flex gap-2"><button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm text-white">{busy ? "Saving..." : "Save Provider"}</button><button type="button" onClick={()=>setShowProviderForm(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button></div>
      </form>}

      {showVersionForm && selected && <form onSubmit={saveVersion} className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="font-semibold">{editingVersionId ? "Update Version" : "Add Version"} — {selected.name}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">Version Type<select className={inputClass+" mt-1"} value={versionForm.versionType} onChange={(e)=>setVersionForm((v)=>({...v,versionType:e.target.value}))}><option value="API">API Version</option><option value="MODEL">Model Version</option></select></label>
          {["versionKey","displayName","documentationUrl","sourceUrl"].map((key)=><label key={key} className="text-sm">{key}<input className={inputClass+" mt-1"} value={versionForm[key]} onChange={(e)=>setVersionForm((v)=>({...v,[key]:e.target.value}))} required={key==="versionKey"}/></label>)}
          {["setup","configuration","compatibility"].map((key)=><label key={key} className="text-sm">{key}<textarea className={inputClass+" mt-1 font-mono text-xs"} rows={4} value={versionForm[key]} onChange={(e)=>setVersionForm((v)=>({...v,[key]:e.target.value}))}/></label>)}
        </div>
        <div className="flex gap-2"><button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm text-white">{busy ? "Saving..." : "Save Version"}</button><button type="button" onClick={()=>setShowVersionForm(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button></div>
      </form>}
    </AdminPageContainer>
  );
}
