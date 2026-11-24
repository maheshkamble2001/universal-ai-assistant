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
      <PageHeader title="Requests" description="View incoming access, capability and feature requests." actions={<button type="button" onClick={loadRequests} disabled={loading} className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-50">Refresh</button>} />
      {error && <ErrorState message={error} onRetry={loadRequests} />}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5"><h2 className="font-semibold">Request queue</h2><p className="mt-1 text-sm text-slate-500">Review request details in the Approval Center before making decisions.</p></div>
        {loading ? <LoadingState message="Loading request queue..." /> : requests.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No requests found.</p> : <div className="divide-y divide-slate-100">{requests.map((row) => <div key={row.requestId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-medium text-slate-900">{row.requestType}</p><p className="mt-1 font-mono text-xs text-slate-500">{row.requestId}</p><p className="mt-1 text-xs text-slate-500">Requester {row.requestedBy?.id || "—"} · Risk {row.riskLevel}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{row.status}</span></div>)}</div>}
      </section>
      <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">Need to approve or reject a request? <Link to="/admin/approvals" className="font-semibold underline">Open Approval Center</Link>.</div>
    </AdminPageContainer>
  );
}
