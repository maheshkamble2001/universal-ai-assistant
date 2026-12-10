import { useCallback, useEffect, useMemo, useState } from "react";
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
const registryRecordsPath = (key) => LEGACY_TYPES.has(key) ? `/classifications/${key}` : `/classifications/types/${key}/records`;

export default function ClassificationManagementPage() {
  const [types, setTypes] = useState([]);
  const [availableTypes, setAvailableTypes] = useState([]);
  const [type, setType] = useState("");
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [registryStatus, setRegistryStatus] = useState("ALL");
  const [registrySearch, setRegistrySearch] = useState("");
  const [registryPage, setRegistryPage] = useState(1);
  const [registryPagination, setRegistryPagination] = useState({ totalPages: 1, totalRecords: 0 });
  const [showTypeForm, setShowTypeForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);\n  const [showDataGenerator, setShowDataGenerator] = useState(false);\n  const [dataGenerating, setDataGenerating] = useState(false);\n  const [dataGenerationCount, setDataGenerationCount] = useState("15");\n  const [dataGenerationInstruction, setDataGenerationInstruction] = useState("");\n  const [dataGenerationSummary, setDataGenerationSummary] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [generationCount, setGenerationCount] = useState("8");
  const [instruction, setInstruction] = useState("");
  const [generationSummary, setGenerationSummary] = useState(null);
  const [editingTypeId, setEditingTypeId] = useState(null);
  const [typeForm, setTypeForm] = useState({ display_name: "", type_key: "", description: "", dimension_name: "", dimension_key: "", purpose: "" });

  const activeTypes = useMemo(() => availableTypes.filter((item) => item.status === "ACTIVE"), [availableTypes]);
  const selectedType = useMemo(() => activeTypes.find((item) => item.type_key === type), [activeTypes, type]);
  const typeLabel = selectedType?.display_name || "Classifications";

  const loadTypes = useCallback(async () => {
    const query = new URLSearchParams({ page: String(registryPage), limit: "12", status: registryStatus });
    if (registrySearch.trim()) query.set("search", registrySearch.trim());
    const [result, activeResult] = await Promise.all([
      apiRequest(`/classifications/types?${query.toString()}`),
      apiRequest("/classifications/types?page=1&limit=100&status=ACTIVE"),
    ]);
    if (!result?.success || !activeResult?.success) throw new Error(result?.message || activeResult?.message || "Unable to load classification types.");
    const rows = Array.isArray(result.data) ? result.data : [];
    const activeRows = Array.isArray(activeResult.data) ? activeResult.data : [];
    setTypes(rows);
    setAvailableTypes(activeRows);
    setRegistryPagination(result.pagination || { totalPages: 1, totalRecords: rows.length });
    if (!activeRows.some((item) => item.type_key === type)) {
      setType(activeRows[0]?.type_key || "");
    }
  }, [registryStatus, registrySearch, registryPage, type]);

  const loadRecords = useCallback(async () => {
    if (!type || !selectedType) { setRecords([]); setLoading(false); return; }
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: "1", limit: "100", status });
      if (search.trim()) query.set("search", search.trim());
      const result = await apiRequest(`${registryRecordsPath(type)}?${query.toString()}`);
      if (!result?.success) throw new Error(result?.message || "Unable to load classification records.");
      setRecords(Array.isArray(result.data) ? result.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load classification records.");
    } finally { setLoading(false); }
  }, [type, selectedType, search, status]);

  useEffect(() => {
    loadTypes().catch((requestError) => setError(requestError.message || "Unable to load classification types."));
  }, [loadTypes]);
  useEffect(() => { loadRecords(); }, [loadRecords]);

  function resetForm() { setForm(EMPTY_FORM); setEditingId(null); }

  async function generateTypes(event) {
    event.preventDefault();
    if (generating) return;
    setGenerating(true); setError(""); setNotice("");
    try {
      const result = await apiRequest("/classifications/types/generate", {
        method: "POST",
        body: { count: Number(generationCount), instruction: instruction.trim(), responseLanguage: "auto" },
      });
      if (!result?.success) throw new Error(result?.message || "AI type generation failed.");
      const data = result.data || {};
      setGenerationSummary(data);
      setNotice(`AI generated ${data.generatedCount || 0} types: ${data.savedCount || 0} saved as drafts, ${data.skippedCount || 0} skipped.`);
      await loadTypes();
    } catch (requestError) { setError(requestError.message || "AI type generation failed."); }
    finally { setGenerating(false); }
  }

  async function generateTypeData(event) {
    event.preventDefault();
    if (!type || dataGenerating) return;
    setDataGenerating(true); setError(""); setNotice(""); setDataGenerationSummary(null);
    try {
      const result = await apiRequest(`/classifications/types/${type}/records/generate`, {
        method: "POST",
        body: { count: Number(dataGenerationCount), instruction: dataGenerationInstruction.trim(), responseLanguage: "auto" },
      });
      if (!result?.success) throw new Error(result?.message || "AI data generation failed.");
      setDataGenerationSummary(result.data || {});
      setNotice(`Generated ${result.data?.generatedCount || 0}; saved ${result.data?.savedCount || 0}; skipped ${result.data?.skippedCount || 0}.`);
      await loadRecords();
    } catch (requestError) { setError(requestError.message || "AI data generation failed."); }
    finally { setDataGenerating(false); }
  }

  function startEditType(item) {
    setShowTypeForm(true);
    setEditingTypeId(item.id);
    setTypeForm({ display_name: item.display_name || "", type_key: item.type_key || "", description: item.description || "", dimension_name: item.dimension_name || "", dimension_key: item.dimension_key || "", purpose: item.purpose || "" });
  }

  async function saveType(event) {
    event.preventDefault();
    setError(""); setNotice("");
    try {
      const result = await apiRequest(`/classifications/types/${editingTypeId}`, { method: "PATCH", body: typeForm });
      if (!result?.success) throw new Error(result?.message || "Unable to save classification type.");
      setNotice("Classification type updated.");
      setEditingTypeId(null);
      setShowTypeForm(false);
      setTypeForm({ display_name: "", type_key: "", description: "", dimension_name: "", dimension_key: "", purpose: "" });
      await loadTypes();
    } catch (requestError) { setError(requestError.message || "Unable to update classification type."); }
  }

  async function archiveType(item) {
    if (!window.confirm(`Archive type "${item.display_name}"? New records will no longer be created under it.`)) return;
    setError(""); setNotice("");
    try {
      const result = await apiRequest(`/classifications/types/${item.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to archive classification type.");
      setNotice(`${item.display_name} archived.`);
      if (type === item.type_key) setType("");
      await loadTypes();
    } catch (requestError) { setError(requestError.message || "Unable to archive classification type."); }
  }

  async function activateType(item) {
    setError(""); setNotice("");
    try {
      const result = await apiRequest(`/classifications/types/${item.id}`, { method: "PATCH", body: { status: "ACTIVE" } });
      if (!result?.success) throw new Error(result?.message || "Unable to activate classification type.");
      setNotice(`${item.display_name} activated.`);
      await loadTypes();
    } catch (requestError) { setError(requestError.message || "Unable to activate classification type."); }
  }

  async function saveRecord(event) {
    event.preventDefault();
    if (!form.name.trim() || saving || !type) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const body = { name: form.name.trim(), code: form.code.trim() || null, description: form.description.trim(), parentId: form.parentId || null };
      const base = registryRecordsPath(type);
      const result = await apiRequest(editingId ? `${base}/${editingId}` : base, { method: editingId ? "PATCH" : "POST", body });
      if (!result?.success) throw new Error(result?.message || "Unable to save classification.");
      setNotice(editingId ? "Classification updated." : "Classification created.");
      resetForm(); await loadRecords();
    } catch (requestError) { setError(requestError.message || "Unable to save classification."); }
    finally { setSaving(false); }
  }

  function startEdit(record) {
    setEditingId(record.id);
    setForm({ name: record.name || "", code: record.code || "", description: record.description || "", parentId: record.parent_id ? String(record.parent_id) : "" });
    setNotice(""); setError("");
  }

  async function archiveRecord(record) {
    if (!window.confirm(`Archive "${record.name}"?`)) return;
    setError(""); setNotice("");
    try {
      const result = await apiRequest(`${registryRecordsPath(type)}/${record.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to archive classification.");
      setNotice("Classification archived.");
      if (String(editingId) === String(record.id)) resetForm();
      await loadRecords();
    } catch (requestError) { setError(requestError.message || "Unable to archive classification."); }
  }

  return (
    <AdminPageContainer>
      <PageHeader title="Classification Management" description="Create classification types, generate type-specific data, and manage records." actions={<span className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">{types.length} registry types</span>} />
      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <form onSubmit={generateTypes} className="space-y-3 rounded-2xl border border-primary/20 bg-primary/5 p-5">
        <div><h2 className="font-semibold text-foreground">AI Classification Type Generation</h2><p className="mt-1 text-sm text-muted-foreground">Main AI generates reusable type definitions and saves them as Draft. Activate a type to start managing its records. Existing classification types remain available.</p></div>
        <div className="grid gap-3 md:grid-cols-[120px_minmax(0,1fr)_auto]">
          <label className="space-y-1 text-xs font-medium text-foreground">Number of types<input type="number" min="1" max="20" value={generationCount} onChange={(event) => setGenerationCount(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
          <label className="space-y-1 text-xs font-medium text-foreground">What should AI focus on? (optional)<input value={instruction} onChange={(event) => setInstruction(event.target.value)} maxLength={1500} placeholder="e.g. Focus on software development and professional services" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
          <button type="submit" disabled={generating || Number(generationCount) < 1 || Number(generationCount) > 20} className="self-end rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{generating ? "Generating..." : "Generate Types"}</button>
        </div>
      </form>
      {generationSummary && <section className="rounded-xl border border-border bg-card p-4 text-sm"><div className="flex flex-wrap gap-x-5 gap-y-1"><span>Generated: <strong>{generationSummary.generatedCount || 0}</strong></span><span>Saved as drafts: <strong>{generationSummary.savedCount || 0}</strong></span><span>Skipped: <strong>{generationSummary.skippedCount || 0}</strong></span></div>{Array.isArray(generationSummary.types) && generationSummary.types.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Created: {generationSummary.types.map((item) => item.display_name).join(", ")}</p>}{Array.isArray(generationSummary.skipped) && generationSummary.skipped.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Skipped codes: {generationSummary.skipped.map((item) => item.type_key || item.reason).join(", ")}</p>}</section>}

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-foreground">Classification Types</h2><p className="text-xs text-muted-foreground">Activate a type, then generate its data or manage records.</p></div><div className="flex flex-wrap gap-2"><select value={registryStatus} onChange={(event) => { setRegistryStatus(event.target.value); setRegistryPage(1); }} className="rounded-lg border border-border bg-background px-3 py-2 text-sm"><option value="ALL">All types</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select></div></div>
        <input value={registrySearch} onChange={(event) => { setRegistrySearch(event.target.value); setRegistryPage(1); }} placeholder="Search classification types..." className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" />
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {types.map((item) => <article key={item.id} className="rounded-xl border border-border p-3"><div className="flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold text-foreground">{item.display_name}</h3><p className="text-xs text-muted-foreground">{item.type_key} · {item.dimension_name}</p></div><span className="rounded-full border border-border px-2 py-0.5 text-[10px]">{item.status}</span></div>{item.description && <p className="mt-2 text-xs text-muted-foreground">{item.description}</p>}<div className="mt-3 flex flex-wrap gap-2">{item.status === "ACTIVE" && <button type="button" onClick={() => { setType(item.type_key); setShowDataGenerator(true); setDataGenerationSummary(null); }} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Generate Data</button>}{item.status !== "ACTIVE" && <button type="button" onClick={() => activateType(item)} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">{item.status === "ARCHIVED" ? "Restore" : "Activate"}</button>}<button type="button" onClick={() => startEditType(item)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold">Edit</button>{item.status === "ACTIVE" && <button type="button" onClick={() => archiveType(item)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive">Archive</button>}</div></article>)}
          {!types.length && <p className="text-sm text-muted-foreground">No registry types found. Adjust the search/filter or generate types.</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground"><span>{registryPagination.totalRecords || 0} types · Page {registryPage} of {Math.max(1, registryPagination.totalPages || 1)}</span><div className="flex gap-2"><button type="button" disabled={registryPage <= 1} onClick={() => setRegistryPage((page) => Math.max(1, page - 1))} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40">Previous</button><button type="button" disabled={registryPage >= (registryPagination.totalPages || 1)} onClick={() => setRegistryPage((page) => page + 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
      </section>

      {showTypeForm && editingTypeId && <form onSubmit={saveType} className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
        <div className="md:col-span-2"><h2 className="font-semibold text-foreground">{editingTypeId ? "Edit Classification Type" : "Create Classification Type"}</h2></div>
        {[[ "display_name", "Type Name" ], [ "type_key", "Type Code" ], [ "dimension_name", "Dimension Name" ], [ "dimension_key", "Dimension Code" ]].map(([key, label]) => <label key={key} className="space-y-1 text-xs font-medium text-foreground">{label}<input required value={typeForm[key]} disabled={Boolean(editingTypeId) && key === "type_key"} onChange={(event) => setTypeForm((current) => ({ ...current, [key]: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>)}
        <label className="space-y-1 text-xs font-medium text-foreground md:col-span-2">Description<textarea rows={2} value={typeForm.description} onChange={(event) => setTypeForm((current) => ({ ...current, description: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
        <label className="space-y-1 text-xs font-medium text-foreground md:col-span-2">Purpose<textarea rows={2} value={typeForm.purpose} onChange={(event) => setTypeForm((current) => ({ ...current, purpose: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" /></label>
        <div className="flex gap-2 md:col-span-2"><button type="submit" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Save Type</button><button type="button" onClick={() => { setEditingTypeId(null); setShowTypeForm(false); }} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold">Cancel</button></div>
      </form>}

      {showDataGenerator && selectedType && <form onSubmit={generateTypeData} className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-foreground">Generate {typeLabel} Data</h2><p className="text-xs text-muted-foreground">Main AI creates personal records only for this selected active type.</p></div><button type="button" onClick={() => setShowDataGenerator(false)} className="rounded-lg border border-border px-3 py-1.5 text-xs">Close</button></div><div className="grid gap-3 md:grid-cols-[120px_minmax(0,1fr)_auto]"><label className="space-y-1 text-xs font-medium">Number of records<input type="number" min="1" max="50" value={dataGenerationCount} onChange={(event) => setDataGenerationCount(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" /></label><label className="space-y-1 text-xs font-medium">Optional direction<input value={dataGenerationInstruction} onChange={(event) => setDataGenerationInstruction(event.target.value)} maxLength={1200} placeholder="e.g. Focus on software engineering skills" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" /></label><button type="submit" disabled={dataGenerating || Number(dataGenerationCount) < 1 || Number(dataGenerationCount) > 50} className="self-end rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{dataGenerating ? "Generating..." : "Generate Data"}</button></div>{dataGenerationSummary && <p className="text-xs text-muted-foreground">Generated {dataGenerationSummary.generatedCount}; saved {dataGenerationSummary.savedCount}; skipped {dataGenerationSummary.skippedCount}.</p>}</form>}{!showDataGenerator && <div className="flex justify-end"><button type="button" onClick={() => setShowDataGenerator(true)} className="rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary">Generate {typeLabel} Data</button></div>}\n\n      <section className="grid gap-4 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium text-foreground">Active Classification Type
          <select value={type} onChange={(event) => { setType(event.target.value); resetForm(); }} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
            {activeTypes.map((item) => <option key={item.type_key} value={item.type_key}>{item.display_name}</option>)}
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium text-foreground">Search {typeLabel}
          <input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={120} placeholder={`Search ${typeLabel.toLowerCase()}...`} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
        </label>
      </section>

      {selectedType && <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold text-foreground">{typeLabel} <span className="text-sm font-normal text-muted-foreground">({records.length})</span></h2><select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm"><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option><option value="ALL">All records</option></select></div>
          {loading ? <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Loading {typeLabel.toLowerCase()}...</div> : records.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No {typeLabel.toLowerCase()} found. Create the first record.</div> : <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">{records.map((record) => <article key={record.id} className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-foreground">{record.name}</h3><span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{record.source}</span>{record.code && <span className="text-xs text-muted-foreground">{record.code}</span>}{record.visibility_scope === "SYSTEM" && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">System</span>}</div>{record.description && <p className="mt-1 text-sm text-muted-foreground">{record.description}</p>}</div>{record.visibility_scope !== "SYSTEM" && record.status === "ACTIVE" && <div className="flex shrink-0 gap-2"><button type="button" onClick={() => startEdit(record)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">Edit</button><button type="button" onClick={() => archiveRecord(record)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">Archive</button></div>}</article>)}</div>}
        </div>
        <form onSubmit={saveRecord} className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5"><div><h2 className="font-semibold text-foreground">{editingId ? "Edit" : "Create"} {typeLabel} record</h2><p className="mt-1 text-xs text-muted-foreground">Records are saved under the selected registry type.</p></div>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Name<input required maxLength={150} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder={`Enter ${typeLabel.toLowerCase()} name`} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" /></label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Code (optional)<input maxLength={80} value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} placeholder="Unique short code" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" /></label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Description<textarea rows={4} maxLength={4000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Describe this classification..." className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" /></label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Parent (optional)<select value={form.parentId} onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"><option value="">No parent</option>{records.filter((record) => record.status === "ACTIVE" && String(record.id) !== String(editingId)).map((record) => <option key={record.id} value={record.id}>{record.name}</option>)}</select></label>
          <div className="flex gap-2"><button type="submit" disabled={saving || !form.name.trim()} className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Create"}</button>{editingId && <button type="button" onClick={resetForm} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold">Cancel</button>}</div>
        </form>
      </section>}
      {!selectedType && <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Activate a Classification Type to begin managing its records.</div>}
    </AdminPageContainer>
  );
}
