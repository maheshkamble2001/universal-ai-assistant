import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";

const fieldClass = "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

export default function ProviderHealthPanel() {
  const [providers, setProviders] = useState([]);
  const [models, setModels] = useState([]);
  const [providerId, setProviderId] = useState("");
  const [modelKey, setModelKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [managedModels, setManagedModels] = useState([]);
  const [persistentHistory, setPersistentHistory] = useState([]);
  const [batchTesting, setBatchTesting] = useState(false);
  const [batchResults, setBatchResults] = useState([]);
  const [healthSummary, setHealthSummary] = useState(null);
  const [healthSummaryLoading, setHealthSummaryLoading] = useState(true);
  const [healthSummaryError, setHealthSummaryError] = useState("");
  const [usageSummary, setUsageSummary] = useState(null);
  const [usageSummaryLoading, setUsageSummaryLoading] = useState(true);
  const [quotaSummary, setQuotaSummary] = useState(null);
  const [quotaPeriodDays, setQuotaPeriodDays] = useState(7);
  const [quotaSummaryLoading, setQuotaSummaryLoading] = useState(true);
  const [quotaSummaryError, setQuotaSummaryError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([apiRequest("/admin/ai-providers"), apiRequest("/admin/ai-providers/models")])
      .then(([providerResult, modelResult]) => {
        if (!providerResult?.success || !Array.isArray(providerResult.data)) throw new Error(providerResult?.message || "Could not load providers.");
        if (!modelResult?.success || !Array.isArray(modelResult.data)) throw new Error(modelResult?.message || "Could not load provider models.");
        if (active) {
          setProviders(providerResult.data);
          setModels(modelResult.data);
          apiRequest("/admin/provider-management/models?limit=100").then((managedResult) => {
            if (managedResult?.success && Array.isArray(managedResult.data)) setManagedModels(managedResult.data);
          }).catch(() => {});
          const first = modelResult.data[0];
          if (first) { setProviderId(first.providerId); setModelKey(first.key); }
        }
      })
      .catch((err) => { if (active) setError(err.message || "Could not load test catalogue."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/admin/provider-management/models/health-summary")
      .then((response) => {
        if (!response?.success) throw new Error(response?.message || "Could not load provider health summary.");
        if (active) { setHealthSummary(response.data || null); setHealthSummaryError(""); }
      })
      .catch((err) => { if (active) setHealthSummaryError(err.message || "Health summary is unavailable."); })
      .finally(() => { if (active) setHealthSummaryLoading(false); });
    return () => { active = false; };
  }, []);

  async function refreshHealthSummary() {
    setHealthSummaryLoading(true);
    setHealthSummaryError("");
    try {
      const response = await apiRequest("/admin/provider-management/models/health-summary");
      if (!response?.success) throw new Error(response?.message || "Could not refresh provider health summary.");
      setHealthSummary(response.data || null);
    } catch (err) {
      setHealthSummaryError(err.message || "Health summary is unavailable.");
    } finally {
      setHealthSummaryLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest("/admin/provider-management/models/usage-summary?days=30")
      .then((response) => { if (active && response?.success) setUsageSummary(response.data || null); })
      .catch(() => {})
      .finally(() => { if (active) setUsageSummaryLoading(false); });
    return () => { active = false; };
  }, []);

  async function refreshUsageSummary() {
    setUsageSummaryLoading(true);
    try {
      const response = await apiRequest("/admin/provider-management/models/usage-summary?days=30");
      if (response?.success) setUsageSummary(response.data || null);
    } finally {
      setUsageSummaryLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    apiRequest("/admin/provider-management/models/quota-summary?days=" + quotaPeriodDays)
      .then((response) => {
        if (!response?.success) throw new Error(response?.message || "Provider quota summary is unavailable.");
        if (active) { setQuotaSummary(response.data || null); setQuotaSummaryError(""); }
      })
      .catch((err) => { if (active) setQuotaSummaryError(err.message || "Provider quota summary is unavailable."); })
      .finally(() => { if (active) setQuotaSummaryLoading(false); });
    return () => { active = false; };
  }, [quotaPeriodDays]);

  async function refreshQuotaSummary() {
    setQuotaSummaryLoading(true);
    setQuotaSummaryError("");
    try {
      const response = await apiRequest("/admin/provider-management/models/quota-summary?days=" + quotaPeriodDays);
      if (!response?.success) throw new Error(response?.message || "Provider quota summary is unavailable.");
      setQuotaSummary(response.data || null);
    } catch (err) {
      setQuotaSummaryError(err.message || "Provider quota summary is unavailable.");
    } finally {
      setQuotaSummaryLoading(false);
    }
  }

  const providerModels = useMemo(() => models.filter((model) => model.providerId === providerId), [models, providerId]);
  const selectedModel = providerModels.find((model) => model.key === modelKey) || providerModels[0] || null;
  const selectedProvider = providers.find((provider) => provider.id === providerId);
  const managedModel = managedModels.find((model) => model.providerSlug === providerId && model.modelKey === selectedModel?.key) || null;

  useEffect(() => {
    let active = true;
    if (managedModel?.id) {
      apiRequest("/admin/provider-management/models/" + managedModel.id + "/test-logs?limit=10")
        .then((response) => { if (active && response?.success && Array.isArray(response.data)) setPersistentHistory(response.data); })
        .catch(() => {});
    } else setPersistentHistory([]);
    return () => { active = false; };
  }, [managedModel?.id]);

  function changeProvider(nextId) {
    setProviderId(nextId);
    const nextModel = models.find((model) => model.providerId === nextId);
    setModelKey(nextModel?.key || "");
    setResult(null);
    setPersistentHistory([]);
  }

  async function loadPersistentHistory(modelId) {
    if (!modelId) return;
    try {
      const response = await apiRequest("/admin/provider-management/models/" + modelId + "/test-logs?limit=10");
      if (response?.success && Array.isArray(response.data)) setPersistentHistory(response.data);
    } catch { /* Session history remains available when the managed record is not accessible. */ }
  }

  async function runAllConfiguredProviderTests() {
    const candidates = providers.map((provider) => ({
      provider,
      model: models.find((model) => model.providerId === provider.id
        && model.configured
        && ["chat-completion", "reasoning", "generation"].includes(model.capability)),
    })).filter((item) => item.model);
    if (!candidates.length) {
      setError("No configured provider models are available for live testing.");
      return;
    }
    setBatchTesting(true);
    setError("");
    setBatchResults([]);
    const completed = [];
    for (const item of candidates) {
      try {
        const response = await apiRequest(
          "/admin/ai-providers/" + encodeURIComponent(item.provider.id) + "/models/" + encodeURIComponent(item.model.key) + "/test",
          { method: "POST", body: {} },
        );
        const data = response?.data || {};
        const result = {
          providerId: item.provider.id,
          providerName: item.provider.name,
          modelKey: item.model.key,
          success: response?.success === true && data.success === true,
          latencyMs: data.latencyMs ?? null,
          code: data.code || (data.success ? "OK" : "TEST_FAILED"),
          historySaved: data.historySaved === true,
          testedAt: data.testedAt || new Date().toISOString(),
        };
        completed.push(result);
        setBatchResults([...completed]);
      } catch (err) {
        completed.push({
          providerId: item.provider.id,
          providerName: item.provider.name,
          modelKey: item.model.key,
          success: false,
          latencyMs: null,
          code: err.code || "REQUEST_FAILED",
          historySaved: false,
          testedAt: new Date().toISOString(),
        });
        setBatchResults([...completed]);
      }
    }
    setBatchTesting(false);
  }

  async function runTest() {
    if (!selectedModel) return;
    setTesting(true);
    setError("");
    setResult(null);
    try {
      const response = await apiRequest("/admin/ai-providers/" + encodeURIComponent(providerId) + "/models/" + encodeURIComponent(selectedModel.key) + "/test", { method: "POST", body: {} });
      const data = response?.data || null;
      setResult(data);
      if (data) setHistory((items) => [{ ...data, historyId: Date.now() + Math.random() }, ...items].slice(0, 10));
      if (managedModel?.id && data?.historySaved) await loadPersistentHistory(managedModel.id);
      if (!response?.success || !data?.success) setError(data?.message || response?.message || "Provider test failed.");
    } catch (err) {
      setError(err.message || "Provider test request failed.");
    } finally {
      setTesting(false);
    }
  }

  return <section className="space-y-5 rounded-2xl border border-border bg-card p-5">
    <div className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-semibold">Scheduled health status</h3><p className="mt-1 text-xs text-muted-foreground">{healthSummary?.lastCheckedAt ? "Latest model test: " + new Date(healthSummary.lastCheckedAt).toLocaleString() : "No scheduled test result has been recorded yet."}</p></div>
        <button type="button" onClick={refreshHealthSummary} disabled={healthSummaryLoading} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{healthSummaryLoading ? "Refreshing…" : "Refresh status"}</button>
      </div>
      {healthSummaryError && <p role="alert" className="mt-3 text-xs text-red-700">{healthSummaryError}</p>}
      {healthSummary && <div className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[["Active providers", healthSummary.totals?.providers ?? 0], ["Enabled models", healthSummary.totals?.models ?? 0], ["Healthy", healthSummary.totals?.healthy ?? 0], ["Unhealthy", healthSummary.totals?.unhealthy ?? 0], ["Untested", healthSummary.totals?.untested ?? 0]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>)}
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Scheduled execution history</p>
            <span className={healthSummary.execution?.enabled ? "text-xs font-medium text-emerald-700" : "text-xs font-medium text-amber-700"}>{healthSummary.execution?.enabled ? "Scheduler enabled" : "Scheduler unavailable"}</span>
          </div>
          {healthSummary.execution?.activeRun && <p className="mt-2 text-xs text-amber-700">A health check is currently running · Started {healthSummary.execution.activeRun.startedAt ? new Date(healthSummary.execution.activeRun.startedAt).toLocaleString() : "—"}</p>}
          <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
            <p className="text-muted-foreground">Last scheduled run: <span className="font-medium text-foreground">{healthSummary.execution?.lastRun?.finishedAt ? new Date(healthSummary.execution.lastRun.finishedAt).toLocaleString() : "Not run yet"}</span></p>
            <p className="text-muted-foreground">Next scheduled run: <span className="font-medium text-foreground">{healthSummary.execution?.nextRunAt ? new Date(healthSummary.execution.nextRunAt).toLocaleString() : "Not scheduled"}</span></p>
          </div>
          {healthSummary.execution?.lastRun && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[["Models checked", healthSummary.execution.lastRun.tested], ["Succeeded", healthSummary.execution.lastRun.succeeded], ["Failed", healthSummary.execution.lastRun.failed], ["Skipped", healthSummary.execution.lastRun.skipped]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold tabular-nums">{value}</p></div>)}
          </div>}
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm font-semibold">Provider usage telemetry</p><p className="text-xs text-muted-foreground">Last 30 days · usage reported by provider responses</p></div>
            <button type="button" onClick={refreshUsageSummary} disabled={usageSummaryLoading} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-50">{usageSummaryLoading ? "Refreshing…" : "Refresh usage"}</button>
          </div>
          {!usageSummary?.available ? <p className="mt-3 text-xs text-amber-700">Usage telemetry is unavailable until Redis is connected. Provider API requests will continue normally.</p> : <>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[["Requests", usageSummary.totals?.requests ?? 0], ["Succeeded", usageSummary.totals?.succeeded ?? 0], ["Failed", usageSummary.totals?.failed ?? 0], ["Rate limited", usageSummary.totals?.rateLimited ?? 0], ["Input tokens", usageSummary.totals?.inputTokens ?? 0], ["Output tokens", usageSummary.totals?.outputTokens ?? 0], ["Avg latency", usageSummary.totals?.averageLatencyMs == null ? "—" : usageSummary.totals.averageLatencyMs + " ms"]].map(([label, value]) => <div key={label} className="rounded-lg bg-muted/40 p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold tabular-nums">{Number.isFinite(value) ? Number(value).toLocaleString() : value}</p></div>)}
            </div>
            {usageSummary.providers?.length > 0 && <div className="mt-3 space-y-2">{usageSummary.providers.map((provider) => <div key={provider.providerId} className="rounded-lg bg-muted/30 p-2"><p className="text-sm font-medium">{provider.providerId}</p><p className="text-xs text-muted-foreground">{provider.requests} requests · {provider.succeeded} succeeded · {provider.failed} failed · {provider.rateLimited} rate limited</p>{provider.models?.map((model) => <p key={model.modelKey} className="mt-1 text-xs text-muted-foreground">{model.modelKey}: {model.inputTokens.toLocaleString()} input / {model.outputTokens.toLocaleString()} output tokens · avg {model.averageLatencyMs == null ? "—" : model.averageLatencyMs + " ms"}</p>)}</div>)}</div>}
            <p className="mt-2 text-xs text-muted-foreground">Token counts are shown only when the provider returns usage metadata. This is not a billing estimate or remaining quota.</p>
          </>}
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm font-semibold">Provider account balance & quota</p><p className="text-xs text-muted-foreground">Live account balance, usage or rate-limit data where the provider exposes a supported endpoint; no estimated values.</p></div>
            <div className="flex items-center gap-2">
              <select aria-label="Provider report period" value={quotaPeriodDays} onChange={(event) => setQuotaPeriodDays(Number(event.target.value))} disabled={quotaSummaryLoading} className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
                <option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option>
              </select>
              <button type="button" onClick={refreshQuotaSummary} disabled={quotaSummaryLoading} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-50">{quotaSummaryLoading ? "Checking…" : "Refresh quota"}</button>
            </div>
          </div>
          {quotaSummaryError && <p role="alert" className="mt-2 text-xs text-red-700">{quotaSummaryError}</p>}
          {!quotaSummary ? <p className="mt-3 text-xs text-muted-foreground">Provider account information has not been loaded.</p> : <>
            <p className="mt-2 text-xs text-muted-foreground">Report period: last {quotaSummary.periodDays || quotaPeriodDays} days · Checked: {quotaSummary.checkedAt ? new Date(quotaSummary.checkedAt).toLocaleString() : "—"}</p>
            <div className="mt-2 divide-y divide-border">
              {quotaSummary.providers?.map((provider) => <div key={provider.providerId} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{provider.providerName}</p><span className={["AVAILABLE", "RATE_LIMIT_HEADERS_AVAILABLE", "USAGE_REPORT_AVAILABLE"].includes(provider.status) ? "text-xs font-semibold text-emerald-700" : "text-xs font-semibold text-amber-700"}>{String(provider.status || "UNKNOWN").replaceAll("_", " ")}</span></div>
                {provider.balances?.length > 0 ? <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{provider.balances.map((balance, index) => <span key={provider.providerId + "-" + index}>{balance.currency}: total {balance.totalBalance ?? "—"} · granted {balance.grantedBalance ?? "—"} · topped up {balance.toppedUpBalance ?? "—"}</span>)}</div> : provider.rateLimits ? <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3"><span>Requests remaining: {provider.rateLimits.requestsRemaining ?? "—"} / {provider.rateLimits.requestLimit ?? "—"}</span><span>Tokens remaining: {provider.rateLimits.tokensRemaining ?? "—"} / {provider.rateLimits.tokenLimit ?? "—"}</span><span>Request reset: {provider.rateLimits.requestsReset ?? "—"}</span><span>Token reset: {provider.rateLimits.tokensReset ?? "—"}</span><span>Model: {provider.rateLimits.modelKey ?? "—"}</span><span>Observed: {provider.rateLimits.observedAt ? new Date(provider.rateLimits.observedAt).toLocaleTimeString() : "—"}</span></div> : provider.costs?.length > 0 ? <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">{provider.costs.map((cost) => <span key={cost.currency}>{provider.periodDays}-day reported cost: {cost.currency} {cost.amount}</span>)}{provider.paginationIncomplete && <span className="text-amber-700">More pages remain; increase the configured page cap to retrieve the full report.</span>}</div> : provider.usage ? <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3"><span>{provider.periodDays}-day input tokens: {provider.usage.inputTokens ?? 0}</span><span>Output tokens: {provider.usage.outputTokens ?? 0}</span><span>Cache read: {provider.usage.cacheReadInputTokens ?? 0}</span><span>Cache creation: {provider.usage.cacheCreationInputTokens ?? 0}</span>{provider.models?.length > 0 && <span>Models reported: {provider.models.length}</span>}{provider.paginationIncomplete && <span className="text-amber-700">Report is partial; additional pages remain.</span>}</div> : <p className="mt-1 text-xs text-muted-foreground">{provider.message || "No account balance details returned."}</p>}
              </div>)}
            </div>
          </>}
        </div>
        {healthSummary.providers?.length > 0 ? <div className="divide-y divide-border">{healthSummary.providers.map((provider) => <div key={provider.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div><p className="font-medium">{provider.name}</p><p className="text-xs text-muted-foreground">{provider.models} enabled models · {provider.healthy} healthy · {provider.unhealthy} unhealthy · {provider.untested} untested</p></div><span className={provider.status === "HEALTHY" ? "text-emerald-700" : provider.status === "UNHEALTHY" ? "text-red-700" : "text-amber-700"}>{provider.status.replaceAll("_", " ")}</span></div>)}</div> : <p className="text-sm text-muted-foreground">No active providers are configured.</p>}
      </div>}
    </div>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Provider Testing & Health</h2><p className="mt-1 text-sm text-muted-foreground">Run real provider requests using backend-held credentials. Only safe test metadata is returned; API keys never leave the backend.</p></div><button type="button" onClick={runAllConfiguredProviderTests} disabled={loading || testing || batchTesting || providers.length === 0} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{batchTesting ? "Testing providers…" : "Test all configured providers"}</button></div>
    {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
      <label className="space-y-1 text-sm">Provider<select value={providerId} onChange={(event) => changeProvider(event.target.value)} disabled={loading || testing} className={fieldClass}><option value="">Select provider</option>{providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}</select></label>
      <label className="space-y-1 text-sm">Model<select value={selectedModel?.key || ""} onChange={(event) => { setModelKey(event.target.value); setResult(null); setPersistentHistory([]); }} disabled={loading || testing || providerModels.length === 0} className={fieldClass}>{providerModels.map((model) => <option key={model.key} value={model.key}>{model.name} · {model.capability}</option>)}</select></label>
      <div className="flex items-end"><button type="button" onClick={runTest} disabled={loading || testing || !selectedModel} className="w-full rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{testing ? "Testing…" : "Run connection test"}</button></div>
    </div>
    {selectedModel && <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Credential status</p><p className="mt-1 font-semibold">{selectedModel.configured ? "Configured" : "Missing"}</p></div>
      <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Model ID</p><p className="mt-1 break-all font-mono text-xs">{selectedModel.modelId || selectedModel.key}</p></div>
      <div className="rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">Provider</p><p className="mt-1 font-semibold">{selectedProvider?.name || providerId}</p></div>
    </div>}
    {batchResults.length > 0 && <div className="space-y-2 rounded-xl border border-border p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Multi-provider live test</h3><span className="text-xs text-muted-foreground">{batchResults.filter((item) => item.success).length} / {batchResults.length} passed</span></div>
      <div className="divide-y divide-border">{batchResults.map((item) => <div key={item.providerId} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"><div><p className="font-medium">{item.providerName} · {item.modelKey}</p><p className="text-xs text-muted-foreground">{item.testedAt ? new Date(item.testedAt).toLocaleString() : "—"} · {item.latencyMs ?? "—"} ms · {item.historySaved ? "History saved" : "History not saved"}</p></div><span className={item.success ? "text-emerald-700" : "text-red-700"}>{item.success ? "Passed" : item.code}</span></div>)}</div>
    </div>}
    {result && <div className={result.success ? "rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4" : "rounded-xl border border-red-500/30 bg-red-500/5 p-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{result.success ? "Connection successful" : "Connection failed"}</h3><span className="text-sm font-semibold tabular-nums">{result.latencyMs ?? "—"} ms</span></div>
      <p className="mt-1 text-sm text-muted-foreground">{result.success ? "The selected model returned a successful live test response." : result.message || result.code}</p>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground"><span>Code: {result.code || "OK"}</span><span>HTTP: {result.statusCode ?? "—"}</span><span>Tested: {result.testedAt ? new Date(result.testedAt).toLocaleString() : "—"}</span><span>{result.historySaved === true ? "History saved to database" : result.historySaved === false ? "History storage unavailable" : "No matching managed model record"}</span></div>
      {result.details && <pre className="mt-3 overflow-x-auto rounded-lg bg-background p-3 text-xs">{JSON.stringify(result.details, null, 2)}</pre>}
    </div>}
    <div className="space-y-2"><div className="flex items-center justify-between"><h3 className="font-medium">Recent test history</h3><span className="text-xs text-muted-foreground">{managedModel ? "Database history · latest 10" : "This browser session · latest 10"}</span></div>
      {managedModel && persistentHistory.length > 0 ? <div className="divide-y divide-border rounded-xl border border-border">{persistentHistory.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><div><p className="font-medium">{managedModel.providerName} / {managedModel.modelKey}</p><p className="text-xs text-muted-foreground">{item.tested_at ? new Date(item.tested_at).toLocaleString() : "Unknown time"} · {item.response_ms ?? "—"} ms</p></div><span className={Number(item.success) === 1 ? "text-emerald-700" : "text-red-700"}>{Number(item.success) === 1 ? "Passed" : item.message || "Failed"}</span></div>)}</div>
      : history.length === 0 ? <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{managedModel ? "No database test history yet. Run a connection test." : "No tests have been run in this session yet."}</p> : <div className="divide-y divide-border rounded-xl border border-border">{history.map((item) => <div key={item.historyId} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"><div><p className="font-medium">{item.providerId} / {item.modelKey}</p><p className="text-xs text-muted-foreground">{item.testedAt ? new Date(item.testedAt).toLocaleString() : "Just now"} · {item.latencyMs ?? "—"} ms</p></div><span className={item.success ? "text-emerald-700" : "text-red-700"}>{item.success ? "Passed" : item.code || "Failed"}</span></div>)}</div>}
    </div>
    <p className="text-xs text-muted-foreground">Tests call the provider API and may consume quota or incur provider charges. Managed model tests persist history in Prisma PostgreSQL; scheduled health monitoring and quota telemetry are separate follow-up work. A successful test does not activate the provider.</p>
  </section>;
}
