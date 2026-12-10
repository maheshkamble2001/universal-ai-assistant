import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function Metric({ label, value, hint }) {
  return (
    <article className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value ?? "—"}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </article>
  );
}

function AggregateTable({ title, rows, nameKey }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
      <div className="border-b border-border p-5"><h2 className="font-semibold text-foreground">{title}</h2></div>
      {rows.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No requests recorded in this period.</p> : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Requests</th><th className="px-4 py-3">Success</th><th className="px-4 py-3">Failed</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row[nameKey]}><td className="px-4 py-3 font-medium text-foreground">{row[nameKey]}</td><td className="px-4 py-3 tabular-nums">{row.requests}</td><td className="px-4 py-3 tabular-nums text-emerald-600 dark:text-emerald-300">{row.successes}</td><td className="px-4 py-3 tabular-nums text-rose-600 dark:text-rose-300">{row.failures}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function AIOperationsPage() {
  const [summary, setSummary] = useState(null);
  const [days, setDays] = useState("7");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest(`/admin/ai-operations?days=${days}`);
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load AI operations.");
      setSummary(result.data);
    } catch (err) {
      setError(err.message || "Unable to load AI operations.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { load(); }, [load]);

  return (
    <AdminPageContainer>
      <PageHeader
        title="AI Operations Center"
        description="Inspect real AI request outcomes, provider/model traffic and latency without exposing prompts, responses or credentials."
        actions={<div className="flex items-center gap-2"><select aria-label="Report period" value={days} onChange={(event) => setDays(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select><button type="button" onClick={load} disabled={loading} className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-muted disabled:opacity-50">Refresh</button></div>}
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? <LoadingState message="Loading AI request telemetry..." /> : summary ? (
        <>
          <section>
            <h2 className="mb-3 font-semibold text-foreground">Request health</h2>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Metric label="Total requests" value={summary.totals.totalRequests} hint={`Last ${summary.periodDays} days`} />
              <Metric label="Successful" value={summary.totals.successfulRequests} />
              <Metric label="Failed" value={summary.totals.failedRequests} />
              <Metric label="Success rate" value={`${summary.totals.successRate}%`} />
              <Metric label="Average latency" value={`${summary.totals.averageLatencyMs} ms`} />
              <Metric label="Token usage" value="Not tracked yet" />
              <Metric label="AI cost" value="Not tracked yet" />
              <Metric label="Recent events" value={summary.recentRequests.length} hint="Latest 25 requests" />
            </div>
          </section>
          <div className="grid gap-4 xl:grid-cols-2">
            <AggregateTable title="Provider performance" rows={summary.byProvider} nameKey="provider" />
            <AggregateTable title="Model performance" rows={summary.byModel} nameKey="model" />
          </div>
          <section className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-sm">
            <div className="border-b border-border p-5"><h2 className="font-semibold text-foreground">Recent AI requests</h2><p className="mt-1 text-xs text-muted-foreground">Metadata only. Prompt and response content are never stored in this telemetry table.</p></div>
            {summary.recentRequests.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No AI requests recorded yet. New requests will appear here.</p> : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Model</th><th className="px-4 py-3">Outcome</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Latency</th><th className="px-4 py-3">Failure code</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{summary.recentRequests.map((row) => <tr key={row.id}><td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{new Date(row.createdAt).toLocaleString()}</td><td className="px-4 py-3">{row.provider || "Unknown"}</td><td className="px-4 py-3">{row.model || "Unknown"}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.outcome === "SUCCESS" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" : "bg-rose-500/10 text-rose-600 dark:text-rose-300"}`}>{row.outcome}</span></td><td className="px-4 py-3 tabular-nums">{row.httpStatus}</td><td className="px-4 py-3 tabular-nums">{row.latencyMs} ms</td><td className="px-4 py-3 text-xs text-muted-foreground">{row.failureCode || "—"}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
          <p className="text-xs leading-5 text-muted-foreground">This phase measures requests handled after telemetry was enabled. It does not reconstruct historical activity. Token counts, pricing and spend are intentionally marked unavailable until providers expose reliable usage metadata and a verified pricing source.</p>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
