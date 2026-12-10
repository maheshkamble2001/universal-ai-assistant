import { useEffect, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";
import { apiRequest } from "../../../lib/apiClient";

export default function ManagementUtilitiesPage() {
  const [utilities, setUtilities] = useState([]);
  const [utilityKey, setUtilityKey] = useState("");
  const [input, setInput] = useState("");
  const [responseLanguage, setResponseLanguage] = useState("auto");
  const [mode, setMode] = useState("main");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const response = await apiRequest("/admin/ai-utilities/catalog");
        if (!response?.success || !Array.isArray(response.data)) {
          throw new Error(response?.message || "Unable to load management utilities.");
        }
        if (active) {
          setUtilities(response.data);
          setUtilityKey(response.data[0]?.key || "");
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to load management utilities.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCatalog();
    return () => { active = false; };
  }, []);

  async function handleExecute(event) {
    event.preventDefault();
    setError("");
    setResult(null);
    setExecuting(true);
    try {
      const response = await apiRequest("/admin/ai-utilities/execute", {
        method: "POST",
        body: { utilityKey, input, responseLanguage, mode },
      });
      if (!response?.success || !response.data?.result?.reply) {
        throw new Error(response?.message || "The utility could not complete the request.");
      }
      setResult(response.data);
    } catch (err) {
      setError(err.message || "The utility could not complete the request.");
    } finally {
      setExecuting(false);
    }
  }

  const selected = utilities.find((item) => item.key === utilityKey);

  return (
    <AdminPageContainer>
      <PageHeader
        title="AI Management Utilities"
        description="Use the configured management AI for read-only project planning, architecture analysis, code review, and security recommendations."
      />
      {error && <ErrorState message={error} />}
      {loading ? <LoadingState message="Loading management utilities..." /> : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={handleExecute} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div>
              <label htmlFor="management-utility" className="mb-2 block text-sm font-semibold text-foreground">Choose utility</label>
              <select id="management-utility" value={utilityKey}
                onChange={(event) => { setUtilityKey(event.target.value); setResult(null); }}
                className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" required>
                {utilities.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
              </select>
              {selected && <p className="mt-2 text-sm text-muted-foreground">{selected.description}</p>}
            </div>
            <div>
              <label htmlFor="management-language" className="mb-2 block text-sm font-semibold text-foreground">Response language</label>
              <select id="management-language" value={responseLanguage}
                onChange={(event) => setResponseLanguage(event.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground">
                <option value="auto">Same as input</option><option value="mr">Marathi</option>
                <option value="en">English</option><option value="hi">Hindi</option>
              </select>
            </div>
            <div>
              <label htmlFor="management-mode" className="mb-2 block text-sm font-semibold text-foreground">Main AI execution mode</label>
              <select id="management-mode" value={mode}
                onChange={(event) => { setMode(event.target.value); setResult(null); }}
                className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground">
                <option value="main">Main — use primary AI provider</option>
                <option value="auto">Auto — fallback across eligible providers</option>
                <option value="all">All — compare eligible providers and synthesize</option>
              </select>
              {mode === "all" && <p className="mt-2 text-xs text-amber-700">All mode sends requests to multiple eligible providers and may consume more provider quota.</p>}
            </div>
            <div>
              <label htmlFor="management-context" className="mb-2 block text-sm font-semibold text-foreground">Your task and context</label>
              <textarea id="management-context" value={input}
                onChange={(event) => setInput(event.target.value)} maxLength={12000} rows={9} required
                placeholder="Describe the project, code snippet, architecture, issue, or development goal..."
                className="w-full resize-y rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
              <p className="mt-1 text-right text-xs text-muted-foreground">{input.length}/12000</p>
            </div>
            <button type="submit" disabled={executing || !utilityKey || !input.trim()}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {executing ? "Working with AI..." : "Run Management Utility"}
            </button>
            <p className="text-xs leading-5 text-muted-foreground">Read-only AI assistance: this page does not edit repository files, change system settings, or deploy code. Review recommendations before taking action.</p>
          </form>
          <section className="min-h-[360px] rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
              <div><h2 className="font-semibold text-foreground">Utility Result</h2><p className="mt-1 text-xs text-muted-foreground">AI-generated recommendation</p></div>
              {result && <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">Completed</span>}
            </div>
            {executing ? <LoadingState message="The selected utility is processing your request..." /> : result ? (
              <>
                <div className="mb-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="rounded-lg bg-muted px-2.5 py-1">Provider: {result.result.provider || "Unknown"}</span>
                  <span className="rounded-lg bg-muted px-2.5 py-1">Model: {result.result.model || "Unknown"}</span>
                  {result.result.routing?.mode && <span className="rounded-lg bg-muted px-2.5 py-1">Mode: {result.result.routing.mode}</span>}
                  {result.result.routing?.selectedProvider && <span className="rounded-lg bg-muted px-2.5 py-1">Selected: {result.result.routing.selectedProvider}</span>}
                  {result.result.routing?.fallbackUsed && <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 text-amber-700">Fallback used</span>}
                </div>
                {result.result.routing?.attemptedProviders?.length > 0 && (
                  <p className="mb-3 text-xs text-muted-foreground">
                    Provider attempts: {result.result.routing.attemptedProviders.join(" → ")}
                  </p>
                )}
                {result.result.routing?.providersUsed?.length > 0 && (
                  <div className="mb-3 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                    <p className="mb-1 font-semibold text-foreground">Providers compared</p>
                    {result.result.routing.providersUsed.map((provider) => (
                      <p key={provider.providerId}>{provider.providerId} · {provider.modelKey}</p>
                    ))}
                    {result.result.routing.aggregation && <p className="mt-1">Result synthesis: {result.result.routing.aggregation}</p>}
                  </div>
                )}
                {result.result.routing?.failures?.length > 0 && (
                  <div className="mb-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-muted-foreground">
                    {result.result.routing.failures.map((failure, index) => (
                      <p key={failure.providerId + index}>{failure.providerId}: {failure.code} — {failure.message}</p>
                    ))}
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">{result.result.reply}</div>
              </>
            ) : <div className="flex min-h-[270px] flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-2xl text-primary">✦</div>
              <p className="font-medium text-foreground">Ready when you are</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">Select a management utility, provide context, and run it to receive AI-assisted recommendations.</p>
            </div>}
          </section>
        </div>
      )}
    </AdminPageContainer>
  );
}
