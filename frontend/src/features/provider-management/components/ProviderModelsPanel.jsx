import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

const fieldClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export default function ProviderModelsPanel() {
  const [providers, setProviders] = useState([]);
  const [models, setModels] = useState([]);
  const [providerId, setProviderId] = useState("");
  const [capability, setCapability] = useState("");
  const [modality, setModality] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [providerResult, modelResult] = await Promise.all([
          apiRequest("/admin/ai-providers"),
          apiRequest("/admin/ai-providers/models"),
        ]);
        if (!providerResult?.success || !Array.isArray(providerResult.data)) throw new Error(providerResult?.message || "Could not load AI providers.");
        if (!modelResult?.success || !Array.isArray(modelResult.data)) throw new Error(modelResult?.message || "Could not load provider models.");
        if (active) {
          setProviders(providerResult.data);
          setModels(modelResult.data);
        }
      } catch (err) {
        if (active) setError(err.message || "Could not load model catalogue.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const capabilities = useMemo(() => [...new Set(models.map((item) => item.capability).filter(Boolean))].sort(), [models]);
  const modalities = useMemo(() => [...new Set(models.flatMap((item) => item.modality || []))].sort(), [models]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return models.filter((item) => {
      if (providerId && item.providerId !== providerId) return false;
      if (capability && item.capability !== capability) return false;
      if (modality && !(item.modality || []).includes(modality)) return false;
      return !query || [item.name, item.key, item.modelId, item.providerId, item.capability].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [models, providerId, capability, modality, search]);

  return <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold">AI Model Catalogue</h2><p className="mt-1 text-sm text-muted-foreground">Live catalogue from the registered provider adapters. Credential status is shown separately from endpoint verification.</p></div>
      <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{loading ? "Loading…" : filtered.length + " models"}</span>
    </div>
    {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <input aria-label="Search models" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search model, provider or capability…" className={fieldClass} />
      <select aria-label="Filter provider" value={providerId} onChange={(event) => setProviderId(event.target.value)} className={fieldClass}><option value="">All providers</option>{providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}</select>
      <select aria-label="Filter capability" value={capability} onChange={(event) => setCapability(event.target.value)} className={fieldClass}><option value="">All capabilities</option>{capabilities.map((item) => <option key={item} value={item}>{item}</option>)}</select>
      <select aria-label="Filter modality" value={modality} onChange={(event) => setModality(event.target.value)} className={fieldClass}><option value="">All modalities</option>{modalities.map((item) => <option key={item} value={item}>{item}</option>)}</select>
    </div>
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">Model</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Capability</th><th className="px-4 py-3">Modality</th><th className="px-4 py-3">Credential</th><th className="px-4 py-3">Endpoint status</th></tr></thead>
        <tbody className="divide-y divide-border">
          {loading ? <tr><td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">Loading provider models…</td></tr> : filtered.length === 0 ? <tr><td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">No models match these filters.</td></tr> : filtered.map((model) => {
            const provider = providers.find((item) => item.id === model.providerId);
            return <tr key={model.providerId + ":" + model.key} className="hover:bg-muted/30">
              <td className="px-4 py-3"><p className="font-medium text-foreground">{model.name}</p><p className="mt-0.5 font-mono text-xs text-muted-foreground">{model.modelId || model.key}</p></td>
              <td className="px-4 py-3">{provider?.name || model.providerId}</td>
              <td className="px-4 py-3">{model.capability}</td>
              <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{(model.modality || []).map((item) => <span key={item} className="rounded-md bg-muted px-2 py-1 text-xs">{item}</span>)}</div></td>
              <td className="px-4 py-3"><span className={model.configured ? "text-emerald-700" : "text-muted-foreground"}>{model.configured ? "Configured" : "Not configured"}</span></td>
              <td className="px-4 py-3"><span className="text-xs text-muted-foreground">{model.connectionVerified === true ? "Verified" : model.connectionVerified === false ? "Failed" : model.status || "Not tested"}</span></td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <p className="text-xs text-muted-foreground">This screen is read-only at this stage: it displays the provider adapters' actual model catalogue and never claims an endpoint is verified just because credentials exist.</p>
  </section>;
}
