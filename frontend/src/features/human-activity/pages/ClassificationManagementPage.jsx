import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const EMPTY_TYPE_FORM = { display_name: "", type_key: "", description: "", dimension_name: "", dimension_key: "", purpose: "" };

export default function ClassificationManagementPage() {
  const [types, setTypes] = useState([]);
  const [typeKey, setTypeKey] = useState("");
  const [managements, setManagements] = useState([]);
  const [managementGenerating, setManagementGenerating] = useState(false);
  const [managementLoading, setManagementLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showTypeManagement, setShowTypeManagement] = useState(false);
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState(null);
  const [typeForm, setTypeForm] = useState(EMPTY_TYPE_FORM);

  const activeTypes = useMemo(() => types.filter((item) => String(item.status || "").toUpperCase() === "ACTIVE"), [types]);
  const selectedType = useMemo(() => activeTypes.find((item) => item.type_key === typeKey), [activeTypes, typeKey]);
  const typeLabel = selectedType?.display_name || "Classification";

  const loadTypes = useCallback(async () => {
    const result = await apiRequest("/classifications/types?page=1&limit=100&status=ALL");
    if (!result?.success) throw new Error(result?.message || "Unable to load classification types.");
    const rows = Array.isArray(result.data) ? result.data : [];
    setTypes(rows);
    const active = rows.filter((item) => String(item.status || "").toUpperCase() === "ACTIVE");
    setTypeKey((current) => active.some((item) => item.type_key === current) ? current : (active[0]?.type_key || ""));
  }, []);

  const loadManagements = useCallback(async () => {
    if (!typeKey) { setManagements([]); return; }
    setManagementLoading(true);
    try {
      const query = new URLSearchParams({ typeKey, status: "ALL" });
      const result = await apiRequest(`/classifications/managements?${query.toString()}`);
      if (!result?.success) throw new Error(result?.message || "Unable to load management collections.");
      setManagements(Array.isArray(result.data) ? result.data : []);
    } catch (err) { setError(err.message || "Unable to load management collections."); }
    finally { setManagementLoading(false); }
  }, [typeKey]);

  async function generateManagements() {
    if (!typeKey || managementGenerating) return;
    setManagementGenerating(true); setError(""); setNotice("");
    try {
      const result = await apiRequest("/classifications/managements/generate", {
        method: "POST",
        body: { typeKey, responseLanguage: "auto", instruction: "Create only globally reusable management collections directly related to human activities. Preserve the original fixed collections for the four foundation types. Do not generate actual records." },
      });
      if (!result?.success) throw new Error(result?.message || "Management collection generation failed.");
      const data = result.data || {};
      setNotice(`${selectedType?.display_name || "Classification"}: ${data.savedCount || 0} Management Collections saved as drafts.`);
      await loadManagements();
    } catch (err) { setError(err.message || "Management collection generation failed."); }
    finally { setManagementGenerating(false); }
  }

  async function updateManagementStatus(item, nextStatus) {
    try {
      const result = await apiRequest(`/classifications/managements/${encodeURIComponent(item.management_key)}/status`, {
        method: "PATCH", body: { status: nextStatus },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to update management collection.");
      setNotice(`${item.display_name} ${nextStatus === "ARCHIVED" ? "deactivated" : "reactivated"}.`);
      await loadManagements();
    } catch (err) { setError(err.message || "Unable to update management collection."); }
  }

  useEffect(() => { loadTypes().catch((err) => setError(err.message || "Unable to load types.")); }, [loadTypes]);
  useEffect(() => { loadManagements(); }, [loadManagements]);

  function editType(item) {
    setEditingTypeId(item.id);
    setTypeForm({ display_name: item.display_name || "", type_key: item.type_key || "", description: item.description || "", dimension_name: item.dimension_name || "", dimension_key: item.dimension_key || "", purpose: item.purpose || "" });
    setShowTypeForm(true);
  }

  async function saveType(event) {
    event.preventDefault();
    try {
      const result = await apiRequest(`/classifications/types/${editingTypeId}`, { method: "PATCH", body: typeForm });
      if (!result?.success) throw new Error(result?.message || "Unable to update type.");
      setNotice("Classification type updated."); setShowTypeForm(false); setEditingTypeId(null); setTypeForm(EMPTY_TYPE_FORM); await loadTypes();
    } catch (err) { setError(err.message || "Unable to update type."); }
  }

  async function changeTypeStatus(item, nextStatus) {
    try {
      const result = nextStatus === "ARCHIVED"
        ? await apiRequest(`/classifications/types/${item.id}`, { method: "DELETE" })
        : await apiRequest(`/classifications/types/${item.id}`, { method: "PATCH", body: { status: "ACTIVE" } });
      if (!result?.success) throw new Error(result?.message || "Unable to update type.");
      setNotice(`${item.display_name} ${nextStatus === "ARCHIVED" ? "archived" : "activated"}.`);
      await loadTypes();
    } catch (err) { setError(err.message || "Unable to update type."); }
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Classification Management" description="Select a Classification Type and generate or manage its Management Collections. AI returns only a name and description for each collection."
        actions={<Link to="/admin/human-activity/classification-types/generate" className="inline-flex items-center rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/15">✦ Generate Classification Types</Link>} />
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}<button type="button" onClick={() => setError("")} className="ml-3 underline">Dismiss</button></div>}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <h2 className="font-semibold text-foreground">Select Classification Type</h2>
          <p className="mt-1 text-sm text-muted-foreground">Management Collections are generated separately for the selected type.</p>
        </div>
        <label className="block max-w-xl space-y-1.5 text-sm font-medium text-foreground">Classification Type
          <select value={typeKey} onChange={(event) => setTypeKey(event.target.value)} required className="w-full rounded-xl border border-border bg-background px-3 py-2.5">
            <option value="">Select classification type</option>
            {activeTypes.map((item) => <option key={item.id} value={item.type_key}>{item.display_name}</option>)}
          </select>
        </label>
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-foreground">Management Collections · {typeLabel}</h2><p className="mt-1 text-sm text-muted-foreground">Each collection contains only a Management Name and Management Description.</p></div>
          <button type="button" onClick={generateManagements} disabled={!selectedType || managementGenerating} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{managementGenerating ? "Generating..." : "✦ Generate Management Collections"}</button>
        </div>
        {managementLoading ? <p className="p-5 text-center text-sm text-muted-foreground">Loading management collections...</p>
          : managements.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No Management Collections yet for this type.</p>
          : <div className="grid gap-3 md:grid-cols-2">{managements.map((item) => <article key={item.management_key} className="rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-sm font-semibold text-foreground">{item.display_name}</h3><p className="mt-1 text-xs text-muted-foreground">{item.management_key}</p></div><span className="rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground">{item.status === "ARCHIVED" ? "INACTIVE" : item.status}</span></div>
              <p className="mt-2 text-sm text-muted-foreground">{item.definition}</p>
              {item.status === "DRAFT" && <button type="button" onClick={() => updateManagementStatus(item, "ACTIVE")} className="mt-3 rounded-lg border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary">Activate</button>}
              {item.status === "ACTIVE" && <button type="button" onClick={() => updateManagementStatus(item, "ARCHIVED")} className="mt-3 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive">Deactivate</button>}
              {item.status === "ARCHIVED" && <button type="button" onClick={() => updateManagementStatus(item, "ACTIVE")} className="mt-3 rounded-lg border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary">Reactivate</button>}
              {item.status === "DRAFT" && <button type="button" onClick={() => updateManagementStatus(item, "ARCHIVED")} className="mt-3 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive">Deactivate</button>}
            </article>)}</div>}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <button type="button" onClick={() => setShowTypeManagement((value) => !value)} className="flex w-full items-center justify-between text-left"><span><strong className="text-sm text-foreground">Classification Type Management</strong><span className="ml-2 text-xs text-muted-foreground">{types.length} total · {activeTypes.length} active</span></span><span className="text-sm text-primary">{showTypeManagement ? "Hide" : "Manage"}</span></button>
        {showTypeManagement && <div className="mt-4 space-y-2">{types.map((item) => {
            const itemStatus = String(item.status || "ACTIVE").toUpperCase();
            return <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"><div><p className="text-sm font-medium">{item.display_name}</p><p className="text-xs text-muted-foreground">{item.type_key} · {item.dimension_name} · {itemStatus}</p></div><div className="flex gap-2"><button type="button" onClick={() => editType(item)} className="rounded-lg border border-border px-3 py-1.5 text-xs">Edit</button>{itemStatus === "ACTIVE" ? <button type="button" onClick={() => changeTypeStatus(item, "ARCHIVED")} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs text-destructive">Archive</button> : <button type="button" onClick={() => changeTypeStatus(item, "ACTIVE")} className="rounded-lg border border-primary/30 px-3 py-1.5 text-xs text-primary">Activate</button>}</div></div>;
          })}</div>}
      </section>

      {showTypeForm && <form onSubmit={saveType} className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-2"><h2 className="font-semibold md:col-span-2">Edit Classification Type</h2>{[["display_name","Type Name"],["type_key","Type Code"],["dimension_name","Dimension Name"],["dimension_key","Dimension Code"]].map(([key,label]) => <label key={key} className="space-y-1 text-sm font-medium">{label}<input required disabled={key === "type_key"} value={typeForm[key]} onChange={(event) => setTypeForm((current) => ({ ...current, [key]: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" /></label>)}<label className="space-y-1 text-sm font-medium md:col-span-2">Description<textarea rows={2} value={typeForm.description} onChange={(event) => setTypeForm((current) => ({ ...current, description: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" /></label><label className="space-y-1 text-sm font-medium md:col-span-2">Purpose<textarea rows={2} value={typeForm.purpose} onChange={(event) => setTypeForm((current) => ({ ...current, purpose: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" /></label><div className="flex gap-2 md:col-span-2"><button type="submit" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Save Type</button><button type="button" onClick={() => { setShowTypeForm(false); setEditingTypeId(null); }} className="rounded-xl border border-border px-4 py-2 text-sm">Cancel</button></div></form>}
    </AdminPageContainer>
  );
}
