import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const STATUS_OPTIONS = ["ALL", "DRAFT", "ACTIVE", "ARCHIVED"];

export default function ClassificationManagementPage() {
  const [types, setTypes] = useState([]);
  const [typeKey, setTypeKey] = useState("");
  const [status, setStatus] = useState("ALL");
  const [managements, setManagements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [actionKey, setActionKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const activeTypes = types.filter((item) => String(item.status || "").toUpperCase() === "ACTIVE");
  const selectedType = activeTypes.find((item) => item.type_key === typeKey);

  const loadTypes = useCallback(async () => {
    const result = await apiRequest("/classifications/types?page=1&limit=100&status=ALL");
    if (!result?.success) throw new Error(result?.message || "Unable to load Classification Types.");
    const rows = Array.isArray(result.data) ? result.data : [];
    setTypes(rows);
    const active = rows.filter((item) => String(item.status || "").toUpperCase() === "ACTIVE");
    setTypeKey((current) => active.some((item) => item.type_key === current) ? current : (active[0]?.type_key || ""));
  }, []);

  const loadManagements = useCallback(async () => {
    if (!typeKey) {
      setManagements([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ typeKey, status });
      const result = await apiRequest(`/classifications/managements?${query.toString()}`);
      if (!result?.success || !Array.isArray(result.data)) {
        throw new Error(result?.message || "Unable to load Management Collections.");
      }
      setManagements(result.data);
    } catch (err) {
      setManagements([]);
      setError(err.message || "Unable to load Management Collections.");
    } finally {
      setLoading(false);
    }
  }, [typeKey, status]);

  useEffect(() => {
    loadTypes().catch((err) => setError(err.message || "Unable to load Classification Types."));
  }, [loadTypes]);

  useEffect(() => {
    loadManagements();
  }, [loadManagements]);

  async function generateManagements() {
    if (!typeKey || generating) return;
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/classifications/managements/generate", {
        method: "POST",
        body: {
          typeKey,
          responseLanguage: "auto",
          instruction: "Create globally reusable Management Collections directly related to human activities. Return only Management Name and Management Description. Do not generate actual records.",
        },
      });
      if (!result?.success) throw new Error(result?.message || "Management Collection generation failed.");
      setNotice(`${selectedType?.display_name || "Classification"}: ${result.data?.savedCount || 0} new Management Collections saved as DRAFT.`);
      await loadManagements();
    } catch (err) {
      setError(err.message || "Management Collection generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  async function updateStatus(item, nextStatus) {
    setActionKey(item.management_key);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/classifications/managements/${encodeURIComponent(item.management_key)}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to update Management Collection status.");
      setNotice(`${item.display_name} ${nextStatus === "ACTIVE" ? "reactivated" : nextStatus === "ARCHIVED" ? "deactivated" : "updated"}.`);
      await loadManagements();
    } catch (err) {
      setError(err.message || "Unable to update Management Collection status.");
    } finally {
      setActionKey("");
    }
  }

  function statusLabel(value) {
    return value === "ARCHIVED" ? "INACTIVE" : value;
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Management Collections"
        description="Manage human-related collections under each Classification Type."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/human-activity/classification-types" className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted">
              Manage Classification Types
            </Link>
            <Link to="/admin/human-activity/classification-types/generate" className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted">
              Generate Classification Type
            </Link>
            <button type="button" onClick={generateManagements} disabled={!selectedType || generating} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
              {generating ? "Generating..." : "✦ Generate Collections"}
            </button>
            <button type="button" onClick={() => { loadTypes().catch((err) => setError(err.message)); loadManagements(); }} disabled={loading || generating} className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50">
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
            Classification Type
            <select value={typeKey} onChange={(event) => setTypeKey(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
              <option value="">Select Classification Type</option>
              {activeTypes.map((item) => <option key={item.id} value={item.type_key}>{item.display_name}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
              {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value === "ARCHIVED" ? "INACTIVE" : value}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">{selectedType?.display_name || "Management Collections"}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Name, description, status and available actions.</p>
          </div>
          <span className="text-xs text-muted-foreground">{managements.length} collection{managements.length === 1 ? "" : "s"}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Management Collection</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">Loading Management Collections...</td></tr>
                : managements.length === 0 ? <tr><td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">{typeKey ? "No Management Collections found for this Classification Type." : "Select a Classification Type to view its collections."}</td></tr>
                : managements.map((item) => {
                  const busy = actionKey === item.management_key;
                  return <tr key={item.management_key} className="hover:bg-muted/30">
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-foreground">{item.display_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.management_key}</p>
                    </td>
                    <td className="max-w-xl px-4 py-3 align-top text-muted-foreground">{item.definition || "—"}</td>
                    <td className="px-4 py-3 align-top">
                      <span className="inline-flex rounded-full border border-border px-2.5 py-1 text-xs font-medium text-foreground">{statusLabel(item.status)}</span>
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      {item.status === "DRAFT" && <button type="button" disabled={busy || Boolean(actionKey)} onClick={() => updateStatus(item, "ACTIVE")} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Updating..." : "Activate"}</button>}
                      {item.status === "ACTIVE" && <button type="button" disabled={busy || Boolean(actionKey)} onClick={() => updateStatus(item, "ARCHIVED")} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Updating..." : "Deactivate"}</button>}
                      {item.status === "ARCHIVED" && <button type="button" disabled={busy || Boolean(actionKey)} onClick={() => updateStatus(item, "ACTIVE")} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Updating..." : "Reactivate"}</button>}
                    </td>
                  </tr>;
                })}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-muted-foreground">Deactivate keeps the Management Collection and its data in the database. It is displayed as INACTIVE and can be reactivated later.</p>
    </AdminPageContainer>
  );
}
