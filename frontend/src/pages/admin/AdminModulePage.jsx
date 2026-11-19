import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiRequest } from "../../api/adminApi";
import AdminPageContainer from "../../components/common/AdminPageContainer";
import PageHeader from "../../components/common/PageHeader";
import LoadingState from "../../components/common/LoadingState";
import ErrorState from "../../components/common/ErrorState";

const moduleConfig = {
  "/admin/features": {
    title: "Feature Management",
    description: "Maintain the feature catalogue and its lifecycle metadata. Registry status does not activate runtime capabilities.",
    endpoint: "/admin/features",
  },
  "/admin/requests": {
    title: "Requests",
    description: "Review feature and access requests through the approval workflow.",
    endpoint: "/admin/requests",
  },
  "/admin/audit-logs": {
    title: "Audit Logs",
    description: "Review system audit activity.",
    endpoint: "/admin/audit-logs",
  },
};

const initialForm = { featureKey: "", name: "", category: "General", description: "" };

export default function AdminModulePage() {
  const location = useLocation();
  const config = moduleConfig[location.pathname];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [features, setFeatures] = useState([]);
  const [auditRows, setAuditRows] = useState([]);
  const [requestRows, setRequestRows] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [auditEntityType, setAuditEntityType] = useState("");
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function loadModule() {
      if (!config?.endpoint) return;
      setLoading(true);
      setError("");
      try {
        const query = new URLSearchParams();
        if (search.trim()) query.set("search", search.trim());
        if (status) query.set("status", status);
        if (location.pathname === "/admin/audit-logs" && auditEntityType) query.set("entityType", auditEntityType);
        const suffix = (location.pathname === "/admin/features" || location.pathname === "/admin/audit-logs") && query.size
          ? `?${query.toString()}`
          : "";
        const result = await apiRequest(`${config.endpoint}${suffix}`);
        if (cancelled) return;
        if (!result?.success) throw new Error(result?.message || "Unable to load this module.");
        if (location.pathname === "/admin/features") {
          setFeatures(Array.isArray(result.data) ? result.data : []);
        } else if (location.pathname === "/admin/audit-logs") {
          setAuditRows(Array.isArray(result.data) ? result.data : []);
          setNotice(result.message || "");
        } else if (location.pathname === "/admin/requests") {
          setRequestRows(Array.isArray(result.data) ? result.data : []);
          setNotice(result.message || "");
        } else {
          setNotice(result.message || "Module access verified.");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Unable to load this module.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadModule();
    return () => { cancelled = true; };
  }, [config?.endpoint, location.pathname, refreshKey, search, status, auditEntityType]);

  async function createFeature(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/admin/features", { method: "POST", body: form });
      setNotice(result?.message || "Feature registered.");
      setForm(initialForm);
      refresh();
    } catch (err) {
      setError(err.message || "Unable to register feature.");
    } finally {
      setSaving(false);
    }
  }

  async function updateLifecycle(id, lifecycleStatus) {
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/admin/features/${id}/lifecycle`, {
        method: "PATCH",
        body: { lifecycleStatus },
      });
      setNotice(result?.message || "Lifecycle updated.");
      refresh();
    } catch (err) {
      setError(err.message || "Unable to update lifecycle.");
    }
  }

  if (!config) {
    return <AdminPageContainer><ErrorState message="Admin module not found. Please check the route." /></AdminPageContainer>;
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={<button type="button" onClick={refresh} disabled={loading} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Refresh</button>}
      />
      {error && <ErrorState message={error} onRetry={refresh} />}
      {notice && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      {location.pathname === "/admin/features" ? (
        <div className="space-y-6">
          <form onSubmit={createFeature} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Register a feature</h2>
            <p className="mt-1 text-sm text-slate-500">New entries start in PLANNED state. No runtime feature is enabled by this form.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Feature key
                <input required maxLength={100} pattern="[a-z0-9]+([._-][a-z0-9]+)*" value={form.featureKey} onChange={(e) => setForm({ ...form, featureKey: e.target.value })} placeholder="example.smart-routing" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="text-sm font-medium text-slate-700">Display name
                <input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Smart Model Routing" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="text-sm font-medium text-slate-700">Category
                <input required minLength={2} maxLength={60} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="text-sm font-medium text-slate-700">Description
                <input maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What this feature is intended to provide" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" />
              </label>
            </div>
            <button type="submit" disabled={saving} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{saving ? "Saving..." : "Register feature"}</button>
          </form>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-semibold text-slate-900">Feature catalogue</h2><p className="mt-1 text-sm text-slate-500">{features.length} feature(s) on this page</p></div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search features..." className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">All lifecycle states</option><option value="PLANNED">Planned</option><option value="AVAILABLE">Available</option><option value="DEPRECATED">Deprecated</option></select>
              </div>
            </div>
            {loading ? <LoadingState message="Loading feature catalogue..." /> : features.length === 0 ? (
              <div className="p-10 text-center"><p className="font-medium text-slate-800">No features found</p><p className="mt-1 text-sm text-slate-500">Register a feature above or change the filters.</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Feature</th><th className="px-5 py-3">Category</th><th className="px-5 py-3">Lifecycle</th><th className="px-5 py-3">Update lifecycle</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {features.map((feature) => <tr key={feature.id}>
                      <td className="px-5 py-4"><p className="font-semibold text-slate-900">{feature.name}</p><p className="font-mono text-xs text-slate-500">{feature.feature_key}</p>{feature.description && <p className="mt-1 max-w-md text-xs text-slate-500">{feature.description}</p>}</td>
                      <td className="px-5 py-4 text-slate-600">{feature.category}</td>
                      <td className="px-5 py-4"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{feature.lifecycle_status}</span></td>
                      <td className="px-5 py-4"><select aria-label={`Lifecycle for ${feature.name}`} value={feature.lifecycle_status} onChange={(e) => updateLifecycle(feature.id, e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"><option value="PLANNED">Planned</option><option value="AVAILABLE">Available</option><option value="DEPRECATED">Deprecated</option></select></td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : location.pathname === "/admin/audit-logs" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold text-slate-900">System audit trail</h2><p className="mt-1 text-sm text-slate-500">Recorded administrative actions; sensitive request bodies, tokens and credentials are not displayed.</p></div><label className="text-xs font-medium text-slate-600">Filter events<select value={auditEntityType} onChange={(event) => setAuditEntityType(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="">All audit events</option><option value="ADMIN_NOTIFICATION">Notification events</option><option value="GROUNDING_REPORT_SCHEDULE">Grounding report events</option></select></label></div>
          {loading ? <LoadingState message="Loading audit history..." /> : auditRows.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No audit events recorded yet.</p> : <div className="overflow-x-auto"><table className="min-w-full divide-y divide-slate-200 text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Outcome</th></tr></thead><tbody className="divide-y divide-slate-100">{auditRows.map((row) => <tr key={row.id}><td className="whitespace-nowrap px-4 py-3 text-slate-500">{new Date(row.created_at).toLocaleString()}</td><td className="px-4 py-3 font-medium text-slate-800">{row.action}</td><td className="px-4 py-3 text-slate-600">{row.entity_type} / {row.entity_id || "—"}</td><td className="px-4 py-3 text-slate-600">{row.actor_user_id ?? "System"}</td><td className="px-4 py-3">{row.outcome}</td></tr>)}</tbody></table></div>}
        </section>
      ) : location.pathname === "/admin/requests" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5"><div><h2 className="font-semibold text-slate-900">Approval request queue</h2><p className="mt-1 text-sm text-slate-500">Requests are governed by the same approval lifecycle and Master Admin decision controls.</p></div><a href="/admin/approvals" className="text-sm font-semibold text-indigo-700 hover:text-indigo-900">Open Approval Center →</a></div>
          {loading ? <LoadingState message="Loading request queue..." /> : requestRows.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No requests found.</p> : <div className="divide-y divide-slate-100">{requestRows.map((row) => <div key={row.requestId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-medium text-slate-900">{row.requestType}</p><p className="mt-1 font-mono text-xs text-slate-500">{row.requestId}</p><p className="mt-1 text-xs text-slate-500">Requester {row.requestedBy?.id || "—"} · Risk {row.riskLevel}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{row.status}</span></div>)}</div>}
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Module status</h2>
          {loading ? <LoadingState message="Checking module access..." /> : <p className="mt-2 text-sm text-slate-600">{notice || "Module access check complete."}</p>}
        </section>
      )}
    </AdminPageContainer>
  );
}
