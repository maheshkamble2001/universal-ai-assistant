import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";
import AIProgressIndicator from "../components/AIProgressIndicator";

const STATUS_OPTIONS = ["ALL", "DRAFT", "ACTIVE", "ARCHIVED"];

export default function ClassificationManagementPage() {
  const [types, setTypes] = useState([]);
  const [typeKey, setTypeKey] = useState("ALL");
  const [searchText, setSearchText] = useState("");
  const [status, setStatus] = useState("ALL");
  const [managements, setManagements] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progressId, setProgressId] = useState(null);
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
    setTypeKey((current) => current === "ALL" || active.some((item) => item.type_key === current) ? current : "ALL");
  }, []);

  const loadManagements = useCallback(async () => {
    if (types.length === 0) { setManagements([]); return; }
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ status: "ALL" });
      if (typeKey !== "ALL") query.set("typeKey", typeKey);
      const result = await apiRequest(`/classifications/managements?${query.toString()}`);
      if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || "Unable to load Management Collections.");
      const typeNames = new Map(types.map((type) => [type.type_key, type.display_name]));
      setManagements(result.data.map((item) => ({ ...item, classification_type_name: item.classification_type_name || typeNames.get(item.type_key) || item.type_key, classification_type_key: item.type_key })));
      setSummary(result.summary || null);
    } catch (err) { setManagements([]); setSummary(null); setError(err.message || "Unable to load Management Collections."); }
    finally { setLoading(false); }
  }, [types, typeKey]);

  useEffect(() => {
    loadTypes().catch((err) => setError(err.message || "Unable to load Classification Types."));
  }, [loadTypes]);

  useEffect(() => {
    loadManagements();
  }, [loadManagements]);

  async function generateManagements() {
    if (!typeKey || generating) return;
    setGenerating(true);
    const nextProgressId = globalThis.crypto?.randomUUID?.() || null;
    setProgressId(nextProgressId);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/classifications/managements/generate", {
        method: "POST",
        body: {
          typeKey,
          progressId: nextProgressId,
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
      setProgressId(null);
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

  function formatCreatedDate(value) {
    if (!value) return "Created";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Created";
    return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "2-digit" }).format(date);
  }

  const visibleManagements = managements.filter((item) => {
    const matchesStatus = status === "ALL" || String(item.status || "").toUpperCase() === status;
    const haystack = [item.display_name, item.management_key, item.definition, item.classification_type_name].filter(Boolean).join(" ").toLowerCase();
    return matchesStatus && haystack.includes(searchText.trim().toLowerCase());
  });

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

            <button type="button" onClick={generateManagements} disabled={!selectedType || generating} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
              {generating ? "Generating..." : "✦ Generate Collections"}
            </button>
            <button type="button" onClick={() => { loadTypes().catch((err) => setError(err.message)); loadManagements(); }} disabled={loading || generating} className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50">
              Refresh
            </button>
          </div>
        }
      />

      <AIProgressIndicator active={generating} progressId={progressId} label="AI is generating Management Collections" />

      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}<button type="button" onClick={() => setError("")} className="ml-3 underline">Dismiss</button></div>}

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_220px] md:items-end">
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Classification Type
            <select value={typeKey} onChange={(event) => setTypeKey(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
              <option value="ALL">All Classification Types</option>
              {types.map((item) => <option key={item.id} value={item.type_key}>{item.display_name}{String(item.status || "").toUpperCase() !== "ACTIVE" ? " (Inactive)" : ""}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Search Management
            <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search name, key, description..." className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
              {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value === "ARCHIVED" ? "INACTIVE" : value}</option>)}
            </select>
          </label>
        </div>
      </section>

      {summary && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">Creation Summary</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Saved collections by Classification Type. Inactive collections are included in Created because they remain stored.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-b border-border p-4 sm:grid-cols-5">
            <div><p className="text-xs text-muted-foreground">Total Created</p><p className="text-xl font-semibold">{summary.totals?.management_collections ?? 0}</p></div>
            <div><p className="text-xs text-muted-foreground">Draft</p><p className="text-xl font-semibold">{summary.totals?.draft ?? 0}</p></div>
            <div><p className="text-xs text-muted-foreground">Active</p><p className="text-xl font-semibold">{summary.totals?.active ?? 0}</p></div>
            <div><p className="text-xs text-muted-foreground">Inactive</p><p className="text-xl font-semibold">{summary.totals?.inactive ?? 0}</p></div>
            <div><p className="text-xs text-muted-foreground">Classification Types</p><p className="text-xl font-semibold">{summary.totals?.classification_types ?? 0}</p></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground"><tr>
                <th className="px-4 py-2.5 font-semibold">Classification Type</th><th className="px-4 py-2.5 font-semibold">Required</th><th className="px-4 py-2.5 font-semibold">Created</th><th className="px-4 py-2.5 font-semibold">Remaining</th><th className="px-4 py-2.5 font-semibold">Draft / Active / Inactive</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {(summary.by_type || []).map((item) => (
                  <tr key={item.type_key} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{item.classification_type_name}</td>
                    <td className="px-4 py-2.5">{item.target_count ?? "Flexible"}</td>
                    <td className="px-4 py-2.5">{item.created_count}</td>
                    <td className="px-4 py-2.5">{item.remaining_count ?? "—"}</td>
                    <td className="px-4 py-2.5 tabular-nums">{item.draft_count} / {item.active_count} / {item.inactive_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">{selectedType?.display_name || "All Management Collections"}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Complete directory of created Management Collections, grouped by Classification Type.</p>
          </div>
          <span className="text-xs text-muted-foreground">{visibleManagements.length} of {managements.length} collections</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Management Collection</th>
                <th className="px-4 py-3 font-semibold">Classification Type</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Creation</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground"><LoadingProgress label="Loading Management Collections" estimateSeconds={8} compact /></td></tr>
                : visibleManagements.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">{managements.length ? "No collections match the selected filters." : "No Management Collections have been created yet."}</td></tr>
                : visibleManagements.map((item) => {
                  const busy = actionKey === item.management_key;
                  return <tr key={item.management_key} className="hover:bg-muted/30">
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-foreground">{item.display_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.management_key}</p>
                    </td>
                    <td className="px-4 py-3 align-top">{item.classification_type_name || "—"}</td>
                    <td className="max-w-xl px-4 py-3 align-top text-muted-foreground">{item.definition || "—"}</td>
                    <td className="px-4 py-3 align-top text-xs text-muted-foreground">{formatCreatedDate(item.created_at || item.createdAt)}</td>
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
