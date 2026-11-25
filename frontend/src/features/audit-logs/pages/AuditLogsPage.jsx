import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingState from "../../../components/common/LoadingState";
import ErrorState from "../../../components/common/ErrorState";

export default function AuditLogsPage() {
  const [rows, setRows] = useState([]);
  const [entityType, setEntityType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAuditLogs = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams();
      if (entityType) query.set("entityType", entityType);
      const result = await apiRequest(`/admin/audit-logs${query.size ? `?${query.toString()}` : ""}`);
      if (!result?.success) throw new Error(result?.message || "Unable to load audit history.");
      setRows(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || "Unable to load audit history.");
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  useEffect(() => { loadAuditLogs(); }, [loadAuditLogs]);

  return (
    <AdminPageContainer>
      <PageHeader title="Audit Logs" description="Review recorded administrative actions and system events. Sensitive request bodies, tokens and credentials are not displayed." actions={<button type="button" onClick={loadAuditLogs} disabled={loading} className="rounded-lg border border-border-border px-4 py-2 text-sm disabled:opacity-50">Refresh</button>} />
      {error && <ErrorState message={error} onRetry={loadAuditLogs} />}
      <section className="overflow-hidden rounded-2xl border border-border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border-border p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold">System audit trail</h2><p className="mt-1 text-sm text-muted-foreground">{rows.length} event(s) returned</p></div><label className="text-xs font-medium text-muted-foreground">Filter events<select value={entityType} onChange={(event) => setEntityType(event.target.value)} className="mt-1 block rounded-lg border border-border-border px-3 py-2 text-sm"><option value="">All audit events</option><option value="ADMIN_NOTIFICATION">Notification events</option><option value="GROUNDING_REPORT_SCHEDULE">Grounding report events</option></select></label></div>
        {loading ? <LoadingState message="Loading audit history..." /> : rows.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No audit events recorded yet.</p> : <div className="overflow-x-auto"><table className="min-w-full divide-y divide-border-border text-left text-sm"><thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Outcome</th></tr></thead><tbody className="divide-y divide-muted">{rows.map((row) => <tr key={row.id}><td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{new Date(row.created_at).toLocaleString()}</td><td className="px-4 py-3 font-medium text-foreground">{row.action}</td><td className="px-4 py-3 text-muted-foreground">{row.entity_type} / {row.entity_id || "—"}</td><td className="px-4 py-3 text-muted-foreground">{row.actor_user_id ?? "System"}</td><td className="px-4 py-3">{row.outcome}</td></tr>)}</tbody></table></div>}
      </section>
    </AdminPageContainer>
  );
}
