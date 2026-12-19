import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import ModelCapabilityDetails from "./ModelCapabilityDetails";

const fieldClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const emptyProvider = { name: "", slug: "", providerType: "external", baseUrl: "", defaultModel: "" };
const emptyModel = { providerId: "", modelKey: "", displayName: "", versionLabel: "", configuration: "{\n  \n}" };

const PROVIDER_SETUP_FILES = Object.freeze({
  anthropic: {
    providerSetup: "backend-new/src/modules/ai/providers/anthropic/utility.js",
    modelCatalogue: "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
    exports: "backend-new/src/modules/ai/providers/anthropic/index.js",
    description: "Anthropic provider client, credentials, API request execution and per-model registry setup.",
  },
  groq: {
    providerSetup: "backend-new/src/modules/ai/providers/groq/utility.js",
    modelCatalogue: "backend-new/src/modules/ai/providers/groq/catalog/model-catalog.js",
    exports: "backend-new/src/modules/ai/providers/groq/index.js",
    description: "Groq SDK client, credential resolution, shared model setup factory and per-model runtime setup files.",
    additionalFiles: [
      "backend-new/src/modules/ai/providers/groq/client/createGroqClient.js",
      "backend-new/src/modules/ai/providers/groq/core/groqModelSetupFactory.js",
      "backend-new/src/modules/ai/providers/groq/models/gpt-oss-120b/setup.js",
      "backend-new/src/modules/ai/providers/groq/models/gpt-oss-20b/setup.js",
      "backend-new/src/modules/ai/providers/groq/models/gpt-oss-safeguard-20b/setup.js",
      "backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-22m/setup.js",
      "backend-new/src/modules/ai/providers/groq/models/llama-prompt-guard-2-86m/setup.js",
      "backend-new/src/modules/ai/providers/groq/models/whisper-large-v3/setup.js",
      "backend-new/src/modules/ai/providers/groq/models/whisper-large-v3-turbo/setup.js",
      "backend-new/src/shared/utilities/groqTaskUtilities.js",
      "backend-new/src/shared/utilities/groqTaskUtilities.test.js",
    ],
  },
  "google-gemini": {
    providerSetup: "backend-new/src/modules/ai/providers/google-gemini/utility.js",
    modelCatalogue: "backend-new/src/modules/ai/providers/google-gemini/catalog/model-catalog.js",
    exports: "backend-new/src/modules/ai/providers/google-gemini/index.js",
    description: "Google GenAI client, credential resolution, model catalogue and model registry setup. Capability-specific setup methods are defined in the setup factory.",
    additionalFiles: [
      "backend-new/src/modules/ai/providers/google-gemini/core/googleAIModelSetupFactory.js",
      "backend-new/src/modules/ai/providers/google-gemini/client/createGoogleGeminiClient.js",
      "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js",
      "backend-new/src/shared/utilities/googleGeminiTaskUtilities.test.js",
    ],
  },
});

function ProviderSetupFiles({ provider }) {
  const setup = PROVIDER_SETUP_FILES[String(provider.slug || "").toLowerCase()];
  if (!setup) return <p className="text-[11px] text-muted-foreground">Runtime setup file mapping is not registered in this UI for this provider.</p>;
  return <details className="rounded-lg border border-border bg-muted/20 p-2.5">
    <summary className="cursor-pointer text-xs font-semibold text-foreground">Provider & model setup files</summary>
    <div className="mt-2 space-y-2 text-xs">
      <p className="text-muted-foreground">{setup.description}</p>
      <div><p className="font-semibold text-foreground">Provider setup / API execution</p><code className="mt-1 block break-all text-muted-foreground">{setup.providerSetup}</code></div>
      <div><p className="font-semibold text-foreground">Provider model catalogue</p><code className="mt-1 block break-all text-muted-foreground">{setup.modelCatalogue}</code></div>
      <div><p className="font-semibold text-foreground">Provider exports / registration entry</p><code className="mt-1 block break-all text-muted-foreground">{setup.exports}</code></div>
      {setup.additionalFiles?.length > 0 && <div><p className="font-semibold text-foreground">Additional setup & utility files</p>{setup.additionalFiles.map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}</div>}
    </div>
  </details>;
}


export default function ProviderModelsPanel() {
  const [providers, setProviders] = useState([]);
  const [models, setModels] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [runtimeMapping, setRuntimeMapping] = useState(null);
  const [runtimeMappingLoading, setRuntimeMappingLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageMeta, setPageMeta] = useState({ total: 0, page: 1, limit: 20, pages: 1, hasNextPage: false, hasPreviousPage: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingProviderId, setSyncingProviderId] = useState(null);
  const [testingModelId, setTestingModelId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [providerForm, setProviderForm] = useState(emptyProvider);
  const [modelForm, setModelForm] = useState(emptyModel);
  const [editingId, setEditingId] = useState(null);
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [showModelForm, setShowModelForm] = useState(false);
  const [testLogs, setTestLogs] = useState({});
  const [activationLogs, setActivationLogs] = useState({});
  const [expandedModelId, setExpandedModelId] = useState(null);
  const [expandedRuntimeModelId, setExpandedRuntimeModelId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", search, providerId: providerFilter });
      const [providerResult, modelResult, catalogueResult] = await Promise.all([
        apiRequest("/admin/provider-management/models/providers"),
        apiRequest("/admin/provider-management/models?" + params.toString()),
        apiRequest("/admin/ai-providers/models"),
      ]);
      if (!providerResult?.success || !Array.isArray(providerResult.data)) throw new Error(providerResult?.message || "Could not load managed providers.");
      if (!modelResult?.success || !Array.isArray(modelResult.data)) throw new Error(modelResult?.message || "Could not load managed models.");
      setProviders(providerResult.data);
      setModels(modelResult.data);
      setPageMeta(modelResult.meta || { total: modelResult.data.length, page, limit: 20, pages: 1, hasNextPage: false, hasPreviousPage: false });
      setCatalogue(catalogueResult?.success && Array.isArray(catalogueResult.data) ? catalogueResult.data : []);
      apiRequest("/admin/provider-management/models/runtime-mapping")
        .then((mappingResult) => setRuntimeMapping(mappingResult?.success ? mappingResult.data : null))
        .catch(() => setRuntimeMapping(null));
    } catch (err) {
      setError(err.message || "Could not load model management data.");
    } finally {
      setLoading(false);
    }
  }, [page, search, providerFilter]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => models, [models]);

  function getRuntimeModel(managedModel) {
    const provider = providers.find((item) => Number(item.id) === Number(managedModel.providerId));
    return catalogue.find((item) => item.providerId === provider?.slug && item.key === managedModel.modelKey) || null;
  }

  async function saveProvider(event) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/providers", {
        method: "POST", body: providerForm,
      });
      if (!response?.success) throw new Error(response?.message || "Could not save provider.");
      setProviderForm(emptyProvider); setShowProviderForm(false);
      setNotice("Provider record saved. It remains disabled until separately configured and approved for activation.");
      await load();
    } catch (err) { setError(err.message || "Could not save provider."); }
    finally { setSaving(false); }
  }

  async function saveModel(event) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      let configuration;
      try { configuration = JSON.parse(modelForm.configuration || "{}"); }
      catch { throw new Error("Configuration must contain valid JSON."); }
      const body = {
        providerId: Number(modelForm.providerId),
        modelKey: modelForm.modelKey,
        displayName: modelForm.displayName,
        versionLabel: modelForm.versionLabel || null,
        configuration,
      };
      const response = editingId
        ? await apiRequest("/admin/provider-management/models/" + editingId, { method: "PATCH", body })
        : await apiRequest("/admin/provider-management/models", { method: "POST", body });
      if (!response?.success) throw new Error(response?.message || "Could not save model.");
      setModelForm(emptyModel); setEditingId(null); setShowModelForm(false);
      setNotice(editingId ? "Model updated." : "Model created in disabled state.");
      await load();
    } catch (err) { setError(err.message || "Could not save model."); }
    finally { setSaving(false); }
  }

  function editModel(model) {
    setEditingId(model.id);
    setModelForm({
      providerId: String(model.providerId),
      modelKey: model.modelKey,
      displayName: model.displayName,
      versionLabel: model.versionLabel || "",
      configuration: JSON.stringify(model.configuration || {}, null, 2),
    });
    setShowModelForm(true);
  }

  async function toggleModel(model) {
    setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/" + model.id + "/enabled", {
        method: "PATCH", body: { enabled: !model.enabled },
      });
      if (!response?.success) throw new Error(response?.message || "Could not update model state.");
      setNotice(!model.enabled ? "Model enabled." : "Model disabled.");
      await load();
    } catch (err) { setError(err.message || "Could not update model state."); }
  }

  async function syncRuntimeModels(provider) {
    setSyncingProviderId(provider.id); setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/providers/" + provider.id + "/sync-runtime-models", {
        method: "POST", body: {},
      });
      if (!response?.success) throw new Error(response?.message || "Could not synchronize runtime models.");
      const summary = response.data || {};
      setNotice((response.message || "Runtime model catalogue synchronized.") + " Created: " + (summary.created ?? 0) + ", already present: " + (summary.skippedExisting ?? 0) + ".");
      await load();
    } catch (err) { setError(err.message || "Could not synchronize runtime models."); }
    finally { setSyncingProviderId(null); }
  }

  async function toggleProvider(provider) {
    const currentlyEnabled = Number(provider.is_enabled) === 1;
    const hasTestedEnabledModel = models.some((model) =>
      Number(model.providerId) === Number(provider.id) && model.enabled && String(model.lastTestStatus).toLowerCase() === "passed"
    );
    if (!currentlyEnabled && !hasTestedEnabledModel) {
      setError("Before activating this provider, enable one of its models and run a successful connection test.");
      return;
    }
    setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/providers/" + provider.id + "/enabled", {
        method: "PATCH", body: { enabled: !currentlyEnabled },
      });
      if (!response?.success) throw new Error(response?.message || "Could not update provider activation.");
      setNotice(!currentlyEnabled ? "Provider activated for automatic AI routing." : "Provider deactivated; automatic routing will stop using it.");
      await load();
    } catch (err) { setError(err.message || "Could not update provider activation."); }
  }

  async function loadProviderActivationHistory(providerId) {
    try {
      const response = await apiRequest("/admin/provider-management/models/providers/" + providerId + "/activation-history?limit=10");
      if (!response?.success) throw new Error(response?.message || "Could not load provider activation history.");
      setActivationLogs((current) => ({ ...current, [providerId]: response.data || [] }));
    } catch (err) { setError(err.message || "Could not load provider activation history."); }
  }

  async function testModelConnection(model) {
    setTestingModelId(model.id); setError(""); setNotice("");
    try {
      const response = await apiRequest("/admin/provider-management/models/" + model.id + "/test", { method: "POST", body: {} });
      if (!response?.success || !response.data?.test) throw new Error(response?.message || "Could not run the model connection test.");
      const result = response.data.test;
      setNotice((result.success ? "Connection test passed." : "Connection test failed: " + result.code + ".") + (result.latencyMs != null ? " Latency: " + result.latencyMs + " ms." : ""));
      await load();
      await loadLogs(model.id);
      const mappingResponse = await apiRequest("/admin/provider-management/models/runtime-mapping");
      setRuntimeMapping(mappingResponse?.success ? mappingResponse.data : null);
    } catch (err) { setError(err.message || "Could not run the model connection test."); }
    finally { setTestingModelId(null); }
  }

  async function loadLogs(modelId) {
    try {
      const response = await apiRequest("/admin/provider-management/models/" + modelId + "/test-logs");
      if (!response?.success) throw new Error(response?.message || "Could not load test history.");
      setTestLogs((current) => ({ ...current, [modelId]: response.data || [] }));
    } catch (err) { setError(err.message || "Could not load test history."); }
  }

  return <section className="space-y-5 rounded-2xl border border-border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold">Managed AI Models</h2><p className="mt-1 text-sm text-muted-foreground">Persist provider and model records in the assigned Prisma PostgreSQL database. New models are created disabled by default.</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setShowProviderForm((value) => !value); setShowModelForm(false); }} className="rounded-lg border border-border px-3 py-2 text-sm">Add provider</button>
        <button type="button" onClick={() => { setEditingId(null); setModelForm({ ...emptyModel, providerId: providers[0] ? String(providers[0].id) : "" }); setShowModelForm((value) => !value); setShowProviderForm(false); }} disabled={providers.length === 0} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">Add model</button>
      </div>
    </div>
    {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-800">{notice}</div>}

    {showProviderForm && <form onSubmit={saveProvider} className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-2">
      <h3 className="font-semibold md:col-span-2">New provider record</h3>
      <label className="space-y-1 text-sm">Provider name<input required maxLength={160} value={providerForm.name} onChange={(e) => setProviderForm({ ...providerForm, name: e.target.value })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm">Unique slug<input required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="anthropic" value={providerForm.slug} onChange={(e) => setProviderForm({ ...providerForm, slug: e.target.value.toLowerCase() })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm">Provider type<input maxLength={40} value={providerForm.providerType} onChange={(e) => setProviderForm({ ...providerForm, providerType: e.target.value })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm">HTTPS base URL<input type="url" placeholder="https://api.example.com/v1" value={providerForm.baseUrl} onChange={(e) => setProviderForm({ ...providerForm, baseUrl: e.target.value })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm md:col-span-2">Default model<input maxLength={200} value={providerForm.defaultModel} onChange={(e) => setProviderForm({ ...providerForm, defaultModel: e.target.value })} className={fieldClass} /></label>
      <p className="text-xs text-muted-foreground md:col-span-2">API keys are not accepted or stored here. Use the encrypted provider credential workflow when it is available.</p>
      <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving…" : "Save provider"}</button><button type="button" onClick={() => setShowProviderForm(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button></div>
    </form>}

    {showModelForm && <form onSubmit={saveModel} className="grid gap-3 rounded-xl border border-border p-4 md:grid-cols-2">
      <h3 className="font-semibold md:col-span-2">{editingId ? "Edit managed model" : "New managed model"}</h3>
      <label className="space-y-1 text-sm">Provider<select required value={modelForm.providerId} disabled={Boolean(editingId)} onChange={(e) => setModelForm({ ...modelForm, providerId: e.target.value })} className={fieldClass}><option value="">Select provider</option>{providers.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.slug})</option>)}</select></label>
      <label className="space-y-1 text-sm">Model key<input required maxLength={200} value={modelForm.modelKey} onChange={(e) => setModelForm({ ...modelForm, modelKey: e.target.value })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm">Display name<input required maxLength={200} value={modelForm.displayName} onChange={(e) => setModelForm({ ...modelForm, displayName: e.target.value })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm">Version label<input maxLength={100} value={modelForm.versionLabel} onChange={(e) => setModelForm({ ...modelForm, versionLabel: e.target.value })} className={fieldClass} /></label>
      <label className="space-y-1 text-sm md:col-span-2">Model configuration (JSON)<textarea rows={5} value={modelForm.configuration} onChange={(e) => setModelForm({ ...modelForm, configuration: e.target.value })} className={fieldClass} /></label>
      <p className="text-xs text-muted-foreground md:col-span-2">Do not put API keys, tokens or other credentials in model configuration. A newly created model remains disabled.</p>
      <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving…" : "Save model"}</button><button type="button" onClick={() => { setShowModelForm(false); setEditingId(null); }} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button></div>
    </form>}

    <details className="rounded-xl border border-border p-4">
      <summary className="cursor-pointer font-semibold">Provider activation <span className="ml-2 text-xs font-normal text-muted-foreground">Status, setup files and audit history</span></summary>
      <div className="mt-3">
      <div className="mb-3"><h3 className="font-semibold">Provider activation</h3><p className="text-xs text-muted-foreground">Only activated providers with enabled, successfully tested models can be selected by Auto / All AI modes. Main AI remains independent.</p></div>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {providers.map((provider) => {
          const enabled = Number(provider.is_enabled) === 1;
          const ready = models.some((model) => Number(model.providerId) === Number(provider.id) && model.enabled && String(model.lastTestStatus).toLowerCase() === "passed");
          const runtimeInstalled = runtimeMapping?.providers?.some((item) => String(item.slug).toLowerCase() === String(provider.slug).toLowerCase() && item.runtimeAdapterRegistered);
          return <div key={provider.id} className="space-y-2 rounded-lg border border-border bg-background p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{provider.name}</p><p className="text-xs text-muted-foreground">{provider.slug} · {enabled ? "Active" : ready ? "Ready to activate" : "Needs enabled + tested model"}</p></div>
              <div className="flex shrink-0 flex-col gap-1">
                <button type="button" onClick={() => toggleProvider(provider)} disabled={!enabled && !ready} className="rounded-md border border-border px-2.5 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40">{enabled ? "Deactivate" : "Activate"}</button>
                <button type="button" onClick={() => loadProviderActivationHistory(provider.id)} className="rounded-md border border-border px-2.5 py-1.5 text-xs">Audit history</button>
              </div>
            </div>
            <ProviderSetupFiles provider={provider} />
            {runtimeInstalled && <button type="button" onClick={() => syncRuntimeModels(provider)} disabled={Boolean(syncingProviderId)} className="w-full rounded-md border border-primary/40 px-3 py-2 text-xs font-semibold text-primary disabled:opacity-50">{syncingProviderId === provider.id ? "Syncing runtime catalogue…" : "Sync runtime model catalogue"}</button>}
            <p className="text-[11px] text-muted-foreground">Newly synchronized models stay disabled and untested. Existing model configuration is preserved.</p>
            {activationLogs[provider.id] && <div className="border-t border-border pt-2 text-xs">
              <p className="mb-1 font-medium">Recent provider audit events</p>
              {activationLogs[provider.id].length ? activationLogs[provider.id].map((event) => <p key={event.id} className="py-1 text-muted-foreground">{event.action.replaceAll("_", " ")} · {event.outcome} · {event.createdAt ? new Date(event.createdAt).toLocaleString() : "Unknown time"} · User {event.actorUserId ?? "system"}</p>) : <p className="text-muted-foreground">No activation history recorded.</p>}
            </div>}
          </div>;
        })}
        {providers.length === 0 && <p className="text-sm text-muted-foreground">Add a provider record to configure activation.</p>}
      </div>
    </div>
    </details>

    <div className="grid gap-3 md:grid-cols-[1fr_240px]">
      <input aria-label="Search managed models" type="search" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Search managed models…" className={fieldClass} />
      <select aria-label="Filter managed model provider" value={providerFilter} onChange={(e) => { setPage(1); setProviderFilter(e.target.value); }} className={fieldClass}><option value="">All providers</option>{providers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
    </div>
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[850px] text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">Model</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Last test</th><th className="px-4 py-3">Actions</th></tr></thead>
        <tbody className="divide-y divide-border">
          {loading ? <tr><td colSpan="5" className="px-4 py-8 text-center text-muted-foreground">Loading managed models…</td></tr> : filtered.length === 0 ? <tr><td colSpan="5" className="px-4 py-8 text-center text-muted-foreground">No managed models found. Add a provider record, then add its models.</td></tr> : filtered.map((model) => <Fragment key={model.id}><tr className="hover:bg-muted/30">
            <td className="px-4 py-3"><p className="font-medium">{model.displayName}</p><p className="mt-0.5 font-mono text-xs text-muted-foreground">{model.modelKey}</p></td>
            <td className="px-4 py-3">{model.providerName || model.providerSlug || model.providerId}</td>
            <td className="px-4 py-3"><span className={model.enabled ? "text-emerald-700" : "text-muted-foreground"}>{model.enabled ? "Enabled" : "Disabled"}</span></td>
            <td className="px-4 py-3 text-xs text-muted-foreground">{model.lastTestStatus || "Not tested"}{model.lastTestedAt ? " · " + new Date(model.lastTestedAt).toLocaleString() : ""}</td>
            <td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => testModelConnection(model)} disabled={Boolean(testingModelId)} className="rounded-md border border-primary/40 px-2.5 py-1.5 text-xs text-primary disabled:opacity-50">{testingModelId === model.id ? "Testing…" : "Test connection"}</button><button type="button" onClick={() => editModel(model)} className="rounded-md border border-border px-2.5 py-1.5 text-xs">Edit</button><button type="button" onClick={() => toggleModel(model)} className="rounded-md border border-border px-2.5 py-1.5 text-xs">{model.enabled ? "Disable" : "Enable"}</button><button type="button" onClick={() => loadLogs(model.id)} className="rounded-md border border-border px-2.5 py-1.5 text-xs">Test history</button><button type="button" onClick={() => setExpandedModelId((current) => current === model.id ? null : model.id)} className="rounded-md border border-primary/40 px-2.5 py-1.5 text-xs text-primary">{expandedModelId === model.id ? "Hide details" : "Tasks & files"}</button></div>{testLogs[model.id] && <div className="mt-2 max-w-sm space-y-1 text-xs text-muted-foreground">{testLogs[model.id].length ? testLogs[model.id].map((log) => <p key={log.id}>{log.success ? "Passed" : "Failed"} · {log.response_ms ?? "—"} ms · {log.tested_at}</p>) : <p>No persisted test history.</p>}</div>}</td>
          </tr>
          {expandedModelId === model.id && <tr><td colSpan="5" className="bg-muted/20 px-4 py-4">{getRuntimeModel(model) ? <ModelCapabilityDetails model={getRuntimeModel(model)} /> : <p className="text-sm text-muted-foreground">No runtime capability metadata is available for this managed model. Sync or register the matching provider model catalogue first.</p>}</td></tr>}
          </Fragment>)}
        </tbody>
      </table>
    </div>

    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>Showing {pageMeta.total === 0 ? 0 : (page - 1) * pageMeta.limit + 1}–{Math.min(page * pageMeta.limit, pageMeta.total)} of {pageMeta.total} managed models</span>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={!pageMeta.hasPreviousPage || loading} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Previous</button>
        <span>Page {pageMeta.page || page} / {pageMeta.pages || 1}</span>
        <button type="button" onClick={() => setPage((value) => value + 1)} disabled={!pageMeta.hasNextPage || loading} className="rounded-lg border border-border px-3 py-2 disabled:opacity-40">Next</button>
      </div>
    </div>
    <details className="rounded-xl border border-border p-4">
      <summary className="cursor-pointer font-semibold">Advanced diagnostics <span className="ml-2 text-xs font-normal text-muted-foreground">Runtime mapping and adapter catalogue</span></summary>
      <div className="mt-3">
      <section className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="font-semibold">Database ↔ Runtime model mapping</h3><p className="text-xs text-muted-foreground">Shows whether each managed model key is backed by an installed runtime adapter and eligible for Main AI Auto / All routing.</p></div>
        <button type="button" onClick={async () => { setRuntimeMappingLoading(true); try { const response = await apiRequest("/admin/provider-management/models/runtime-mapping"); setRuntimeMapping(response?.success ? response.data : null); } catch { setRuntimeMapping(null); } finally { setRuntimeMappingLoading(false); } }} disabled={runtimeMappingLoading} className="rounded-lg border border-border px-3 py-2 text-xs disabled:opacity-50">{runtimeMappingLoading ? "Checking…" : "Refresh mapping"}</button>
      </div>
      {runtimeMapping ? <>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {[["Managed models", runtimeMapping.totals?.total ?? 0], ["Eligible", runtimeMapping.totals?.eligible ?? 0], ["Installed adapters", runtimeMapping.totals?.runtimeAdapters ?? 0], ["Adapters not managed", runtimeMapping.totals?.adaptersWithoutManagedProvider ?? 0], ["Runtime adapter missing", runtimeMapping.totals?.RUNTIME_ADAPTER_MISSING ?? 0], ["Runtime model missing", runtimeMapping.totals?.RUNTIME_MODEL_MISSING ?? 0]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>)}
        </div>
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Installed runtime adapters</p>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {(runtimeMapping.runtimeAdapters || []).map((adapter) => <div key={adapter.id} className="rounded-lg border border-border bg-background p-2">
              <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-medium">{adapter.name}</p><span className={adapter.managed ? "text-xs font-semibold text-emerald-700" : "text-xs font-semibold text-amber-700"}>{adapter.managed ? "Managed" : "Not managed"}</span></div>
              <p className="mt-1 text-xs text-muted-foreground">{adapter.id} · {adapter.modelCount} runtime models · {adapter.configured ? "Credential configured" : "Credential not configured"}</p>
              {adapter.capabilities?.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{adapter.capabilities.join(" · ")}</p>}
            </div>)}
            {!runtimeMapping.runtimeAdapters?.length && <p className="text-xs text-muted-foreground">No runtime adapters are registered.</p>}
          </div>
        </div>
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
          {runtimeMapping.mappings?.map((item) => <div key={item.modelId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2">
            <div className="min-w-0"><p className="truncate text-sm font-medium">{item.providerName || item.providerId || "Unknown provider"} · {item.displayName || item.modelKey}</p><p className="break-all font-mono text-xs text-muted-foreground">{item.modelKey}{item.runtimeModelId ? " → " + item.runtimeModelId : ""}</p>{item.reason && <p className="mt-1 text-xs text-muted-foreground">{item.reason}</p>}</div>
            <span className={item.eligible ? "shrink-0 text-xs font-semibold text-emerald-700" : "shrink-0 text-xs font-semibold text-amber-700"}>{String(item.status || "UNKNOWN").replaceAll("_", " ")}</span>
          </div>)}
          {!runtimeMapping.mappings?.length && <p className="text-sm text-muted-foreground">No managed models have been registered yet.</p>}
        </div>
      </> : <p className="mt-3 text-xs text-amber-700">Runtime mapping diagnostics are unavailable. Check that Prisma PostgreSQL and the runtime provider registry are connected.</p>}
    </section>
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Adapter Runtime Catalogue</h3><p className="text-xs text-muted-foreground">Read-only models discovered from installed provider adapters; these are not database records.</p></div><span className="text-xs text-muted-foreground">{catalogue.length} catalogue entries</span></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{catalogue.map((item) => {
        const runtimeModelId = item.providerId + ":" + item.key;
        const expanded = expandedRuntimeModelId === runtimeModelId;
        return <div key={runtimeModelId} className={`flex min-w-0 items-center justify-between gap-2 rounded-lg border p-3 ${expanded ? "border-primary bg-primary/5" : "border-border bg-background"}`}>
          <div className="min-w-0"><p className="truncate text-sm font-medium">{item.name || item.key}</p><p className="truncate text-xs text-muted-foreground">{item.providerId} / {item.key}</p></div>
          <button type="button" onClick={() => setExpandedRuntimeModelId((current) => current === runtimeModelId ? null : runtimeModelId)} aria-expanded={expanded} className="shrink-0 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90">
            {expanded ? "Hide details" : "View details"}
          </button>
        </div>;
      })}</div>
      {catalogue.filter((item) => item.providerId + ":" + item.key === expandedRuntimeModelId).map((item) => <div key={expandedRuntimeModelId} className="mt-4"><ModelCapabilityDetails model={item} /></div>)}
      </div>
    </details>
    <p className="text-xs text-muted-foreground">Provider/model records and test history are stored in Prisma PostgreSQL. Provider activation is Master Admin-only and requires at least one enabled model with a successful connection test. Provider activation and credential save/rotation/clear events are stored in the existing Supabase audit_logs table. Auto / All routing uses only activated providers and enabled, successfully tested models.</p>
  </section>;
}
