import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const STATUS_OPTIONS = ["ALL", "DRAFT", "ACTIVE", "ARCHIVED"];

export default function ClassificationTypeManagementPage() {
  const [types, setTypes] = useState([]);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTypes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: "1", limit: "100", status, search: search.trim() });
      const response = await apiRequest(`/classifications/types?${query.toString()}`);
      if (!response?.success || !Array.isArray(response.data)) {
        throw new Error(response?.message || "Unable to load Classification Types.");
      }
      setTypes(response.data);
    } catch (err) {
      setTypes([]);
      setError(err.message || "Unable to load Classification Types.");
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => { loadTypes(); }, [loadTypes]);

  async function updateStatus(item, nextStatus) {
    if (!item?.id || actionId !== null) return;
    setActionId(item.id);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest(`/classifications/types/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      if (!response?.success) throw new Error(response?.message || "Unable to update Classification Type status.");
      setNotice(`${item.display_name}: ${nextStatus === "ACTIVE" ? (item.status === "ARCHIVED" ? "reactivated" : "activated") : "deactivated"}.`);
      await loadTypes();
    } catch (err) {
      setError(err.message || "Unable to update Classification Type status.");
    } finally {
      setActionId(null);
    }
  }

  const statusLabel = (value) => value === "ARCHIVED" ? "INACTIVE" : value;

  return (
    <AdminPageContainer>
      <PageHeader
        title="Classification Type Management"
        description="Manage the shared top-level Classification Types used by Human Activity Management."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/human-activity/classification-types/generate" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
              ✦ Generate Types
            </Link>
            <button type="button" onClick={loadTypes} disabled={loading} className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50">
              Refresh
            </button>
          </div>
        }
      />

      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}<button type="button" onClick={() => setError("")} className="ml-3 underline">Dismiss</button></div>}

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px] md:items-end">
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Search Classification Types
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, key or description" className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
              {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Classification Types</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Review each type and control whether it is available for use.</p>
          </div>
          <span className="text-xs text-muted-foreground">{types.length} type{types.length === 1 ? "" : "s"}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Classification Type</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Dimension</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Loading Classification Types...</td></tr>
                : types.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No Classification Types found.</td></tr>
                : types.map((item) => {
                  const busy = actionId === item.id;
                  return <tr key={item.id || item.type_key} className="hover:bg-muted/30">
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-foreground">{item.display_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.type_key}</p>
                    </td>
                    <td className="max-w-lg px-4 py-3 align-top text-muted-foreground">{item.description || "—"}</td>
                    <td className="px-4 py-3 align-top">
                      <p className="text-foreground">{item.dimension_name || "—"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.dimension_key || ""}</p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="inline-flex rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground">{statusLabel(item.status)}</span>
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      {item.status === "DRAFT" && <button type="button" disabled={busy || actionId !== null} onClick={() => updateStatus(item, "ACTIVE")} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Updating..." : "Activate"}</button>}
                      {item.status === "ACTIVE" && <button type="button" disabled={busy || actionId !== null} onClick={() => updateStatus(item, "ARCHIVED")} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Updating..." : "Deactivate"}</button>}
                      {item.status === "ARCHIVED" && <button type="button" disabled={busy || actionId !== null} onClick={() => updateStatus(item, "ACTIVE")} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Updating..." : "Reactivate"}</button>}
                    </td>
                  </tr>;
                })}
            </tbody>
          </table>
        </div>
      </section>
      <div className="flex justify-end">
        <Link to="/admin/human-activity/classifications" className="text-sm font-medium text-primary hover:underline">Open Management Collections</Link>
      </div>
      <p className="text-xs text-muted-foreground">Deactivate keeps the Classification Type and its associated data in the database. It is shown as INACTIVE and can be reactivated later.</p>
    </AdminPageContainer>
  );
}
