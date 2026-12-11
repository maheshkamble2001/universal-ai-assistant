import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const LEGACY_TYPES = new Set([
  "professions", "roles", "designations", "skills", "expertise", "categories",
  "responsibilities", "departments", "businesses", "industries", "requirements",
  "goals", "objectives", "projects", "clients", "processes", "workflows",
  "locations", "resources", "tools",
]);
const EMPTY_FORM = { name: "", code: "", description: "", parentId: "" };
const EMPTY_TYPE_FORM = { display_name: "", type_key: "", description: "", dimension_name: "", dimension_key: "", purpose: "" };
const recordsPath = (key) => LEGACY_TYPES.has(key) ? `/classifications/${key}` : `/classifications/types/${key}/records`;

export default function ClassificationManagementPage() {
  const [types, setTypes] = useState([]);
  const [typeKey, setTypeKey] = useState("");
  const [records, setRecords] = useState([]);
  const [managements, setManagements] = useState([]);
  const [managementGenerating, setManagementGenerating] = useState(false);
  const [managementLoading, setManagementLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [count, setCount] = useState("15");
  const [instruction, setInstruction] = useState("");
  const [generation, setGeneration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showTypeManagement, setShowTypeManagement] = useState(false);
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState(null);
  const [typeForm, setTypeForm] = useState(EMPTY_TYPE_FORM);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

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

  const loadRecords = useCallback(async () => {
    if (!typeKey) { setRecords([]); setLoading(false); return; }
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: "1", limit: "100", status });
      if (search.trim()) query.set("search", search.trim());
      const result = await apiRequest(`${recordsPath(typeKey)}?${query.toString()}`);
      if (!result?.success) throw new Error(result?.message || "Unable to load records.");
      setRecords(Array.isArray(result.data) ? result.data : []);
    } catch (err) { setError(err.message || "Unable to load records."); }
    finally { setLoading(false); }
  }, [typeKey, status, search]);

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
      setNotice(`${item.display_name} ${nextStatus.toLowerCase()}.`);
      await loadManagements();
    } catch (err) { setError(err.message || "Unable to update management collection."); }
  }

  useEffect(() => { loadTypes().catch((err) => setError(err.message || "Unable to load types.")); }, [loadTypes]);
  useEffect(() => { loadRecords(); }, [loadRecords]);
  useEffect(() => { loadManagements(); }, [loadManagements]);

  async function generateData(event) {
    event.preventDefault();
    if (!typeKey || generating) return;
    setGenerating(true); setError(""); setNotice(""); setGeneration(null);
    try {
      const result = await apiRequest(`/classifications/types/${typeKey}/records/generate`, {
        method: "POST",
        body: { count: Number(count), instruction: instruction.trim(), responseLanguage: "auto" },
      });
      if (!result?.success) throw new Error(result?.message || "AI data generation failed.");
      setGeneration(result.data || {});
      setNotice(`${typeLabel}: ${result.data?.savedCount || 0} records saved; ${result.data?.skippedCount || 0} duplicates/invalid records skipped.`);
      await loadRecords();
    } catch (err) { setError(err.message || "AI data generation failed."); }
    finally { setGenerating(false); }
  }

  function resetRecordForm() { setForm(EMPTY_FORM); setEditingId(null); }

  async function saveRecord(event) {
    event.preventDefault();
    if (!form.name.trim() || saving || !typeKey) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const body = { name: form.name.trim(), code: form.code.trim() || null, description: form.description.trim(), parentId: form.parentId || null };
      const base = recordsPath(typeKey);
      const result = await apiRequest(editingId ? `${base}/${editingId}` : base, { method: editingId ? "PATCH" : "POST", body });
      if (!result?.success) throw new Error(result?.message || "Unable to save record.");
      setNotice(editingId ? "Record updated." : "Record created.");
      resetRecordForm(); await loadRecords();
    } catch (err) { setError(err.message || "Unable to save record."); }
    finally { setSaving(false); }
  }

  function editRecord(record) {
    setEditingId(record.id);
    setForm({ name: record.name || "", code: record.code || "", description: record.description || "", parentId: record.parent_id ? String(record.parent_id) : "" });
  }

  async function archiveRecord(record) {
    if (!window.confirm(`Archive "${record.name}"?`)) return;
    try {
      const result = await apiRequest(`${recordsPath(typeKey)}/${record.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to archive record.");
      setNotice("Record archived."); if (String(editingId) === String(record.id)) resetRecordForm(); await loadRecords();
    } catch (err) { setError(err.message || "Unable to archive record."); }
  }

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
      <PageHeader title="Classification Management" description="Select a Classification Type, define its human-related Management Collections, then generate and manage the records under those collections."
        actions={<Link to="/admin/human-activity/classification-types/generate" className="inline-flex items-center rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/15">✦ Generate Classification Types</Link>} />
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}<button type="button" onClick={() => setError("")} className="ml-3 underline">Dismiss</button></div>}

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <h2 className="font-semibold text-foreground">Generate Classification Data</h2>
          <p className="mt-1 text-sm text-muted-foreground">Choose one active type. AI will generate records only for that type.</p>
        </div>
        <form onSubmit={generateData} className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_120px_minmax(0,1.5fr)_auto] md:items-end">
          <label className="space-y-1.5 text-sm font-medium text-foreground">Classification Type
            <select value={typeKey} onChange={(event) => { setTypeKey(event.target.value); setGeneration(null); resetRecordForm(); }} required className="w-full rounded-xl border border-border bg-background px-3 py-2.5">
              <option value="">Select classification type</option>
              {activeTypes.map((item) => <option key={item.id} value={item.type_key}>{item.display_name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium text-foreground">Records
            <input type="number" min="1" max="50" value={count} onChange={(event) => setCount(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-foreground">Optional instruction
            <input value={instruction} onChange={(event) => setInstruction(event.target.value)} maxLength={1200} placeholder="e.g. Focus on software development skills" className="w-full rounded-xl border border-border bg-background px-3 py-2.5" />
          </label>
          <button type="submit" disabled={!typeKey || generating || Number(count) < 1 || Number(count) > 50} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{generating ? "Generating..." : "Generate Records"}</button>
        </form>
        {generation && <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
          <div className="flex flex-wrap gap-x-5 gap-y-1"><span>Requested/generated: <strong>{generation.generatedCount || 0}</strong></span><span>Saved: <strong>{generation.savedCount || 0}</strong></span><span>Skipped: <strong>{generation.skippedCount || 0}</strong></span></div>
          {Array.isArray(generation.skipped) && generation.skipped.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Skipped items: {generation.skipped.map((item) => item.name || item.reason).filter(Boolean).join(", ")}</p>}
        </div>}
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-foreground">Management Collections · {typeLabel}</h2><p className="mt-1 text-sm text-muted-foreground">AI defines the human-related record domains, scope, attributes, relationships and validation rules for this Classification Type. These are definitions, not actual records.</p></div>
          <button type="button" onClick={generateManagements} disabled={!selectedType || managementGenerating} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{managementGenerating ? "Generating..." : "✦ Generate Management Collections"}</button>
        </div>
        {managementLoading ? <p className="p-5 text-center text-sm text-muted-foreground">Loading management collections...</p>
          : managements.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No Management Collections yet for this type. Generate them to define which human-related records belong here.</p>
          : <div className="grid gap-3 md:grid-cols-2">{managements.map((item) => <article key={item.management_key} className="rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-sm font-semibold text-foreground">{item.display_name}</h3><p className="mt-1 text-xs text-muted-foreground">{item.management_key}</p></div><span className="rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground">{item.status}</span></div>
              {item.purpose && <p className="mt-2 text-sm text-muted-foreground">{item.purpose}</p>}
              <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">{item.definition}</p>
              {item.status === "DRAFT" && <button type="button" onClick={() => updateManagementStatus(item, "ACTIVE")} className="mt-3 rounded-lg border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary">Activate</button>}
              {item.status === "ACTIVE" && <button type="button" onClick={() => updateManagementStatus(item, "ARCHIVED")} className="mt-3 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive">Archive</button>}
            </article>)}</div>}
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-foreground">{typeLabel} Records</h2><p className="text-xs text-muted-foreground">{selectedType ? `Manage records belonging to ${selectedType.display_name}.` : "Select a type to view its records."}</p></div>
          <span className="rounded-lg bg-muted px-3 py-1.5 text-xs text-muted-foreground">{records.length} records loaded</span>
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
          <input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={120} placeholder={`Search ${typeLabel.toLowerCase()} records...`} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" />
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"><option value="ACTIVE">Active records</option><option value="ARCHIVED">Archived records</option><option value="ALL">All records</option></select>
        </div>
        {!selectedType ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No active classification types available. Activate a type below to begin.</p>
          : loading ? <p className="p-6 text-center text-sm text-muted-foreground">Loading records...</p>
          : records.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No records found for {typeLabel}. Generate records above or create one manually.</p>
          : <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">{records.map((record) => <article key={record.id} className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-foreground">{record.name}</h3>{record.code && <span className="text-xs text-muted-foreground">{record.code}</span>}<span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{record.source || "MANUAL"}</span></div>{record.description && <p className="mt-1 text-sm text-muted-foreground">{record.description}</p>}</div>{record.visibility_scope !== "SYSTEM" && record.status === "ACTIVE" && <div className="flex gap-2"><button type="button" onClick={() => editRecord(record)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold">Edit</button><button type="button" onClick={() => archiveRecord(record)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive">Archive</button></div>}</article>)}</div>}
      </section>

      {selectedType && <form onSubmit={saveRecord} className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
        <div className="md:col-span-2"><h2 className="font-semibold text-foreground">{editingId ? "Edit" : "Add"} {typeLabel} Record</h2><p className="mt-1 text-xs text-muted-foreground">Manual records are also saved under the selected classification type.</p></div>
        <label className="space-y-1 text-sm font-medium">Name<input required maxLength={150} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" /></label>
        <label className="space-y-1 text-sm font-medium">Code (optional)<input maxLength={80} value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" /></label>
        <label className="space-y-1 text-sm font-medium md:col-span-2">Description<textarea rows={2} maxLength={4000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" /></label>
        <label className="space-y-1 text-sm font-medium md:col-span-2">Parent record (optional)<select value={form.parentId} onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5"><option value="">No parent</option>{records.filter((item) => item.status === "ACTIVE" && String(item.id) !== String(editingId)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <div className="flex gap-2 md:col-span-2"><button type="submit" disabled={saving || !form.name.trim()} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Add Record"}</button>{editingId && <button type="button" onClick={resetRecordForm} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold">Cancel</button>}</div>
      </form>}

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
