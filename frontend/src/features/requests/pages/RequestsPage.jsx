import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

export default function RequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await apiRequest("/admin/requests");
      if (!result?.success) throw new Error(result?.message || "Unable to load requests.");
      setRequests(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || "Unable to load requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  return (
    <AdminPageContainer>
      <PageHeader title="Requests" description="View incoming access, capability and feature requests." actions={<button type="button" onClick={loadRequests} disabled={loading} className="rounded-xl border border-border bg-background px-4 py-2 text-sm text-foreground transition hover:bg-muted disabled:opacity-50">Refresh</button>} />
      {error && <ErrorState message={error} onRetry={loadRequests} />}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border p-5"><h2 className="font-semibold">Request queue</h2><p className="mt-1 text-sm text-muted-foreground">Review request details in the Approval Center before making decisions.</p></div>
        {loading ? <LoadingState message="Loading request queue..." /> : requests.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No requests found.</p> : <div className="divide-y divide-border/70">{requests.map((row) => <div key={row.requestId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-medium text-foreground">{row.requestType}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{row.requestId}</p><p className="mt-1 text-xs text-muted-foreground">Requester {row.requestedBy?.id || "—"} · Risk {row.riskLevel}</p></div><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">{row.status}</span></div>)}</div>}
      </section>
      <div className="rounded-xl border border-primary/20 bg-primary/10 p-4 text-sm text-primary">Need to approve or reject a request? <Link to="/admin/approvals" className="font-semibold underline">Open Approval Center</Link>.</div>
    </AdminPageContainer>
  );
}
