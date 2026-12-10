import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const TYPES = [
  ["professions", "Professions"], ["roles", "Roles"], ["designations", "Designations"],
  ["skills", "Skills"], ["expertise", "Expertise"], ["categories", "Categories"],
  ["responsibilities", "Responsibilities"], ["departments", "Departments"],
  ["businesses", "Businesses"], ["industries", "Industries"], ["requirements", "Requirements"],
  ["goals", "Goals"], ["objectives", "Objectives"], ["projects", "Projects"],
  ["clients", "Clients"], ["processes", "Processes"], ["workflows", "Workflows"],
  ["locations", "Locations"], ["resources", "Resources"], ["tools", "Tools"],
];

const EMPTY_FORM = { name: "", code: "", description: "", parentId: "" };

export default function ClassificationManagementPage() {
  const [type, setType] = useState("professions");
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const typeLabel = useMemo(() => TYPES.find(([key]) => key === type)?.[1] || "Classifications", [type]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: "1", limit: "100", status });
      if (search.trim()) query.set("search", search.trim());
      const result = await apiRequest(`/classifications/${type}?${query.toString()}`);
      if (!result?.success) throw new Error(result?.message || "Unable to load classifications.");
      setRecords(Array.isArray(result.data) ? result.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load classifications.");
    } finally {
      setLoading(false);
    }
  }, [type, search, status]);

  useEffect(() => { loadRecords(); }, [loadRecords]);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  async function saveRecord(event) {
    event.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body = {
        name: form.name.trim(),
        code: form.code.trim() || null,
        description: form.description.trim(),
        parentId: form.parentId || null,
      };
      const result = await apiRequest(editingId ? `/classifications/${type}/${editingId}` : `/classifications/${type}`, {
        method: editingId ? "PATCH" : "POST",
        body,
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save classification.");
      setNotice(editingId ? "Classification updated." : "Classification created.");
      resetForm();
      await loadRecords();
    } catch (requestError) {
      setError(requestError.message || "Unable to save classification.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(record) {
    setEditingId(record.id);
    setForm({ name: record.name || "", code: record.code || "", description: record.description || "", parentId: record.parent_id ? String(record.parent_id) : "" });
    setNotice("");
    setError("");
  }

  async function archiveRecord(record) {
    if (!window.confirm(`Archive "${record.name}"?`)) return;
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/classifications/${type}/${record.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to archive classification.");
      setNotice("Classification archived.");
      if (String(editingId) === String(record.id)) resetForm();
      await loadRecords();
    } catch (requestError) {
      setError(requestError.message || "Unable to archive classification.");
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Classification Management"
        description="Manage the master data used to identify and classify human work. Each classification type is managed independently."
        actions={<span className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">20 independent types</span>}
      />

      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <section className="grid gap-4 rounded-2xl border border-border bg-card p-5 md:grid-cols-[1fr_1fr]">
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          Classification Type
          <select value={type} onChange={(event) => { setType(event.target.value); resetForm(); }}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
            {TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="space-y-1.5 text-sm font-medium text-foreground">
          Search {typeLabel}
          <input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={120}
            placeholder={`Search ${typeLabel.toLowerCase()}...`}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
        </label>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-foreground">{typeLabel} <span className="text-sm font-normal text-muted-foreground">({records.length})</span></h2>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm">
              <option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option><option value="ALL">All records</option>
            </select>
          </div>
          {loading ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Loading {typeLabel.toLowerCase()}...</div>
          ) : records.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No {typeLabel.toLowerCase()} found. Create one manually to get started.</div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
              {records.map((record) => (
                <article key={record.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-foreground">{record.name}</h3>
                      <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{record.source}</span>
                      {record.code && <span className="text-xs text-muted-foreground">{record.code}</span>}
                      {record.visibility_scope === "SYSTEM" && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">System</span>}
                    </div>
                    {record.description && <p className="mt-1 text-sm text-muted-foreground">{record.description}</p>}
                  </div>
                  {record.visibility_scope !== "SYSTEM" && (
                    <div className="flex shrink-0 gap-2">
                      {record.status === "ACTIVE" && <button type="button" onClick={() => startEdit(record)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted">Edit</button>}
                      {record.status === "ACTIVE" && <button type="button" onClick={() => archiveRecord(record)} className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">Archive</button>}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={saveRecord} className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5">
          <div>
            <h2 className="font-semibold text-foreground">{editingId ? "Edit" : "Create"} {typeLabel.slice(0, -1) || "Classification"}</h2>
            <p className="mt-1 text-xs text-muted-foreground">User-created records remain separate from shared system records.</p>
          </div>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Name
            <input required maxLength={150} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder={`Enter ${typeLabel.toLowerCase().replace(/s$/, "")} name`} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Code (optional)
            <input maxLength={80} value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))}
              placeholder="Unique short code" className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Description
            <textarea rows={4} maxLength={4000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              placeholder="Describe this classification..." className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">Parent (optional)
            <select value={form.parentId} onChange={(event) => setForm((current) => ({ ...current, parentId: event.target.value }))}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
              <option value="">No parent</option>
              {records.filter((record) => record.status === "ACTIVE" && String(record.id) !== String(editingId)).map((record) => <option key={record.id} value={record.id}>{record.name}</option>)}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving || !form.name.trim()} className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Create"}</button>
            {editingId && <button type="button" onClick={resetForm} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold">Cancel</button>}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
        <h2 className="text-sm font-semibold text-foreground">AI Data Generation</h2>
        <p className="mt-1 text-sm text-muted-foreground">AI generation will be connected independently for this selected classification type: Generate All, Generate Selected, Generate Missing and Regenerate Selected. It will not create child or related classification records automatically.</p>
      </section>
    </AdminPageContainer>
  );
}
