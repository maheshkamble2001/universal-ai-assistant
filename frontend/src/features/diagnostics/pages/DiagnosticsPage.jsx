import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

function Metric({ label, value }) {
  return <article className="rounded-2xl border border-border bg-card/90 p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value ?? 0}</p></article>;
}

export default function DiagnosticsPage() {
  const [data, setData] = useState(null);
  const [days, setDays] = useState("7");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest(`/admin/diagnostics/events?days=${days}`);
      if (!result?.success || !result.data) throw new Error(result?.message || "Unable to load diagnostics.");
      setData(result.data);
    } catch (err) {
      setError(err.message || "Unable to load diagnostics.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { load(); }, [load]);

  return (
    <AdminPageContainer>
      <PageHeader title="Debugging & Diagnostics" description="Review server-side failures using request correlation IDs and sanitized technical metadata. Request bodies, prompts, credentials and stack traces are not stored." actions={<div className="flex gap-2"><select aria-label="Diagnostics period" value={days} onChange={(event) => setDays(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select><button type="button" onClick={load} disabled={loading} className="rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted font-semibold text-foreground disabled:opacity-50">Refresh</button></div>} />
      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? <LoadingState message="Loading diagnostic events..." /> : data ? (
        <>
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3"><Metric label="Total events" value={data.totals.total} /><Metric label="Server errors" value={data.totals.serverErrors} /><Metric label="Client errors" value={data.totals.clientErrors} /></section>
          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-5"><h2 className="font-semibold text-foreground">Recent server errors</h2><p className="mt-1 text-xs text-muted-foreground">Maximum 100 events · last {data.periodDays} days</p></div>
            {data.events.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No server errors recorded in this period.</p> : <div className="overflow-x-auto"><table className="min-w-full divide-y divide-border text-left text-sm"><thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Error</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">HTTP</th><th className="px-4 py-3">Route</th><th className="px-4 py-3">Request ID</th></tr></thead><tbody className="divide-y divide-border/70">{data.events.map((event) => <tr key={event.id}><td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{new Date(event.createdAt).toLocaleString()}</td><td className="px-4 py-3 font-medium">{event.errorType}</td><td className="px-4 py-3 text-xs">{event.errorCode || "—"}</td><td className="px-4 py-3 tabular-nums">{event.httpStatus}</td><td className="px-4 py-3 font-mono text-xs">{event.method} {event.route}</td><td className="px-4 py-3"><button type="button" onClick={() => navigator.clipboard?.writeText(event.requestId)} className="font-mono text-xs text-primary hover:underline" title="Copy request ID">{event.requestId}</button></td></tr>)}</tbody></table></div>}
          </section>
          <p className="text-xs leading-5 text-muted-foreground">Each API response includes an X-Request-Id header. For unexpected server errors, the request ID is also returned in the response body. Detailed stack traces remain in server logs and are not exposed in this admin page.</p>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
