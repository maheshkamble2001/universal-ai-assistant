import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";
import AIProgressIndicator from "../components/AIProgressIndicator";

const EMPTY_FORM = { name: "", code: "", description: "" };
const PROFESSION_DOMAIN_DEFAULTS = {
  personal: { label: "Personal", scope: "Personal-life occupations and identity contexts only. Include personal vocation and self-development contexts without inventing any private person details.", rules: "Use inclusive reusable occupation concepts; do not assume sensitive personal attributes or invent real people, addresses, employers or credentials." },
  professional: { label: "Professional", scope: "All professional occupations across industries, including technology, healthcare, education, finance, manufacturing, public service, trades, creative work and self-employment. Do not restrict to IT.", rules: "Use globally recognized occupations and specializations; distinguish profession from role, designation, skill and expertise; avoid duplicates and fabricated people, employers or credentials." },
  it: { label: "IT", scope: "IT professions only: software engineer/developer, frontend/backend/full-stack, mobile, embedded, cloud, DevOps, SRE, cybersecurity, data, AI/ML, QA/test, network, database, systems, IT support, product and IT project roles. Include recognized specializations and globally relevant enterprise/startup contexts; exclude unrelated non-IT occupations.", rules: "Use recognized IT occupations and specializations; distinguish professions from job titles, roles, skills and expertise; use accurate industry terminology; avoid duplicates, regional synonyms and non-IT occupations; do not invent people, employers or credentials." },
};

export default function ProfessionManagementPage() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [taskLinksFor, setTaskLinksFor] = useState(null);
  const [taskLinks, setTaskLinks] = useState([]);
  const [taskLinksLoading, setTaskLinksLoading] = useState(false);
  const [taskLinksError, setTaskLinksError] = useState("");
  const [showAIForm, setShowAIForm] = useState(false);
  const [aiInstruction, setAIInstruction] = useState("");
  const [aiDomain, setAIDomain] = useState("it");
  const [aiCount, setAICount] = useState(15);
  const [aiScope, setAIScope] = useState("IT professions only: software engineer/developer, frontend/backend/full-stack, mobile, embedded, cloud, DevOps, SRE, cybersecurity, data, AI/ML, QA/test, network, database, systems, IT support, product and IT project roles. Include recognized specializations and globally relevant enterprise/startup contexts; exclude unrelated non-IT occupations.");
  const [aiRequiredFields, setAIRequiredFields] = useState("name, description");
  const [aiOptionalFields, setAIOptionalFields] = useState("code");
  const [aiQualityRules, setAIQualityRules] = useState("Use recognized IT occupations and specializations; distinguish professions from job titles, roles, skills and expertise; use accurate industry terminology; avoid duplicates, regional synonyms and non-IT occupations; do not invent people, employers or credentials.");
  const [aiRelationshipInstructions, setAIRelationshipInstructions] = useState("Do not fabricate IDs or modify existing related records. Only attach relationships when supported by the current schema and valid existing records.");
  const [aiBusy, setAIBusy] = useState(false);
  const [aiProgressId, setAIProgressId] = useState("");

  const loadProfessions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: "1", limit: "100", status });
      if (search.trim()) query.set("search", search.trim());
      const result = await apiRequest(`/classifications/professions?${query.toString()}`);
      if (!result?.success || !Array.isArray(result.data)) {
        throw new Error(result?.message || "Unable to load professions.");
      }
      setItems(result.data);
    } catch (err) {
      setError(err.message || "Unable to load professions.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => { loadProfessions(); }, [loadProfessions]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
    setError("");
    setNotice("");
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({ name: item.name || "", code: item.code || "", description: item.description || "" });
    setShowForm(true);
    setError("");
    setNotice("");
  }

  async function saveProfession(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(
        editingId ? `/classifications/professions/${editingId}` : "/classifications/professions",
        { method: editingId ? "PATCH" : "POST", body: form },
      );
      if (!result?.success) throw new Error(result?.message || "Unable to save profession.");
      setNotice(editingId ? "Profession updated successfully." : "Profession created successfully.");
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadProfessions();
    } catch (err) {
      setError(err.message || "Unable to save profession.");
    } finally {
      setSaving(false);
    }
  }


  async function generateProfessions(event) {
    event.preventDefault();
    if (aiBusy) return;
    const progressId = globalThis.crypto?.randomUUID?.() || "";
    setAIProgressId(progressId);
    setAIBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/classifications/types/professions/records/generate", {
        method: "POST",
        body: {
          instruction: aiInstruction.trim(),
          count: Math.min(100, Math.max(1, Number(aiCount) || 15)),
          responseLanguage: "auto",
          domain: aiDomain,
          specification: {
            scope: aiScope,
            requiredFields: aiRequiredFields.split(",").map(value => value.trim()).filter(Boolean),
            optionalFields: aiOptionalFields.split(",").map(value => value.trim()).filter(Boolean),
            qualityRules: aiQualityRules.split("\n").map(value => value.trim()).filter(Boolean),
            relationshipInstructions: aiRelationshipInstructions,
          },
          ...(progressId ? { progressId } : {}),
        },
      });
      if (!result?.success || !result.data) throw new Error(result?.message || "AI profession generation failed.");
      const { savedCount = 0, skippedCount = 0, generatedCount = 0, relationshipCreatedCount = 0 } = result.data;
      setNotice(`AI reviewed ${generatedCount} suggestions: ${savedCount} saved, ${relationshipCreatedCount} relationships linked and ${skippedCount} duplicates or invalid suggestions skipped.`);
      setAIInstruction("");
      setShowAIForm(false);
      await loadProfessions();
    } catch (err) {
      setError(err.message || "AI profession generation failed.");
    } finally {
      setAIBusy(false);
      setAIProgressId("");
    }
  }

  async function openTaskLinks(item) {
    setTaskLinksFor(item);
    setTaskLinks([]);
    setTaskLinksError("");
    setTaskLinksLoading(true);
    try {
      const result = await apiRequest(`/classifications/professions/${item.id}/task-links`);
      if (!result?.success || !Array.isArray(result.data)) {
        throw new Error(result?.message || "Unable to load linked tasks.");
      }
      setTaskLinks(result.data);
    } catch (err) {
      setTaskLinksError(err.message || "Unable to load linked tasks.");
    } finally {
      setTaskLinksLoading(false);
    }
  }

  async function archiveProfession(item) {
    if (busyId !== null) return;
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/classifications/professions/${item.id}`, { method: "DELETE" });
      if (!result?.success) throw new Error(result?.message || "Unable to archive profession.");
      setNotice(`${item.name} archived. It has not been permanently deleted.`);
      await loadProfessions();
    } catch (err) {
      setError(err.message || "Unable to archive profession.");
    } finally {
      setBusyId(null);
    }
  }

  async function reactivateProfession(item) {
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/classifications/professions/${item.id}`, {
        method: "PATCH", body: { status: "ACTIVE" },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to reactivate profession.");
      setNotice(`${item.name} reactivated.`);
      await loadProfessions();
    } catch (err) {
      setError(err.message || "Unable to reactivate profession.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Profession Management"
        description="Maintain the global profession catalogue used to describe people's professional identities."
        actions={
          <button type="button" onClick={openCreate} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
            + Add Profession
          </button>
        }
      />

      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">AI Profession Assistant</h2>
            <p className="mt-1 text-sm text-muted-foreground">Generate profession suggestions, validate them, and skip existing duplicates automatically.</p>
          </div>
          <button type="button" onClick={() => setShowAIForm((value) => !value)} disabled={aiBusy} className="rounded-lg border border-border px-3 py-2 text-sm font-medium disabled:opacity-50">
            {showAIForm ? "Close AI Generator" : "Generate with AI"}
          </button>
        </div>
        {showAIForm && <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3">
          <h3 className="text-sm font-semibold">{PROFESSION_DOMAIN_DEFAULTS[aiDomain].label} Profession Generation Flow</h3>
          <p className="mt-1 text-sm text-muted-foreground">{aiDomain === "it" ? "Identify IT discipline → split into recognized specializations → validate as an occupation (not a role, skill or designation) → link only to verified existing roles, skills, expertise, industries or departments." : PROFESSION_DOMAIN_DEFAULTS[aiDomain].scope}</p>
          <p className="mt-1 text-sm text-muted-foreground">Primary parent Management: {aiDomain === "personal" ? "Domain root" : "Industry Management"}.</p>
          <p className="mt-1 text-xs text-muted-foreground">No direct User relationship is created. Only verified existing Management relationships are considered.</p>
        </div>}
        {showAIForm && <form onSubmit={generateProfessions} className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">
            Generation Domain
            <select value={aiDomain} onChange={(event) => { const nextDomain = event.target.value; setAIDomain(nextDomain); setAIScope(PROFESSION_DOMAIN_DEFAULTS[nextDomain].scope); setAIQualityRules(PROFESSION_DOMAIN_DEFAULTS[nextDomain].rules); setAIRelationshipInstructions("Link only to verified existing records in the selected domain. Never create direct User relationships or modify linked records."); }} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="personal">Personal</option><option value="professional">Professional</option><option value="it">IT</option></select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Instructions (optional)
            <input value={aiInstruction} onChange={(event) => setAIInstruction(event.target.value)} maxLength={1200} placeholder="e.g. Include healthcare, technology and skilled trades..." className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Number of suggestions
            <input type="number" min="1" max="100" value={aiCount} onChange={(event) => setAICount(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">
            Generation scope
            <textarea rows={2} value={aiScope} onChange={(event) => setAIScope(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Required fields (comma-separated)
            <input value={aiRequiredFields} onChange={(event) => setAIRequiredFields(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Optional fields (comma-separated)
            <input value={aiOptionalFields} onChange={(event) => setAIOptionalFields(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Quality rules
            <textarea rows={3} value={aiQualityRules} onChange={(event) => setAIQualityRules(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Relationship instructions
            <textarea rows={3} value={aiRelationshipInstructions} onChange={(event) => setAIRelationshipInstructions(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={aiBusy} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{aiBusy ? "Generating..." : "Start Generation"}</button>
          </div>
        </form>}
        <AIProgressIndicator progressId={aiProgressId} active={aiBusy} label="Generating and validating profession suggestions" />
      </section>

      {showForm && (
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-foreground">{editingId ? "Edit Profession" : "Create Profession"}</h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-sm text-muted-foreground hover:text-foreground">Cancel</button>
          </div>
          <form onSubmit={saveProfession} className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">
              Profession Name *
              <input required minLength={2} maxLength={150} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Software Developer" className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              Code (optional)
              <input maxLength={120} value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} placeholder="e.g. SWD" className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
            </label>
            <label className="space-y-1.5 text-sm font-medium md:col-span-2">
              Description
              <textarea rows={3} maxLength={4000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Describe this profession and its typical scope..." className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
            </label>
            <div className="flex justify-end gap-2 md:col-span-2">
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" disabled={saving || form.name.trim().length < 2} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                {saving ? "Saving..." : editingId ? "Save Changes" : "Create Profession"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
          <label className="space-y-1.5 text-sm font-medium">
            Search Professions
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, code or description..." className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5">
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Inactive</option>
              <option value="ALL">All</option>
            </select>
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h2 className="font-semibold text-foreground">Profession Directory</h2>
            <p className="text-xs text-muted-foreground">Personal entries are private to their owner; system entries are shared.</p>
          </div>
          <span className="text-xs text-muted-foreground">{items.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-4 py-3">Profession</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Description</th><th className="px-4 py-3">Task Links</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? <tr><td colSpan={6} className="px-4 py-10 text-center"><LoadingProgress label="Loading professions" estimateSeconds={8} compact /></td></tr>
                : items.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No professions found. Add the first profession to begin.</td></tr>
                : items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium text-foreground">{item.name}<p className="mt-1 text-xs text-muted-foreground">{item.slug}</p></td>
                    <td className="px-4 py-3">{item.code || "—"}</td>
                    <td className="max-w-lg px-4 py-3 text-muted-foreground">{item.description || "—"}</td>
                    <td className="px-4 py-3 text-xs">
                      {Number(item.task_link_count || 0) > 0
                        ? <button type="button" onClick={() => openTaskLinks(item)} className="font-medium text-primary underline underline-offset-2">{item.task_link_count} linked task{Number(item.task_link_count) === 1 ? "" : "s"}</button>
                        : <span className="text-muted-foreground">No task links</span>}
                    </td>
                    <td className="px-4 py-3 text-xs">{item.visibility_scope === "SYSTEM" ? "System" : item.source || "Manual"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {item.visibility_scope !== "SYSTEM" && item.status !== "ARCHIVED" && <button type="button" onClick={() => openEdit(item)} className="rounded-md border border-border px-2.5 py-1.5 text-xs">Edit</button>}
                        {item.visibility_scope !== "SYSTEM" && item.status !== "ARCHIVED" && <button type="button" disabled={busyId === item.id} onClick={() => archiveProfession(item)} className="rounded-md border border-border px-2.5 py-1.5 text-xs text-destructive disabled:opacity-50">{busyId === item.id ? "Working..." : "Archive"}</button>}
                        {item.visibility_scope !== "SYSTEM" && item.status === "ARCHIVED" && <button type="button" disabled={busyId === item.id} onClick={() => reactivateProfession(item)} className="rounded-md border border-border px-2.5 py-1.5 text-xs disabled:opacity-50">{busyId === item.id ? "Working..." : "Reactivate"}</button>}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
      {taskLinksFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setTaskLinksFor(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="profession-task-links-title" className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-border p-4">
              <div>
                <h2 id="profession-task-links-title" className="font-semibold text-foreground">Tasks linked to {taskLinksFor.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">Active Task Classification Links for this Profession.</p>
              </div>
              <button type="button" onClick={() => setTaskLinksFor(null)} className="rounded-md border border-border px-3 py-1.5 text-sm">Close</button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-4">
              {taskLinksLoading ? <LoadingProgress label="Loading linked tasks" estimateSeconds={5} compact />
                : taskLinksError ? <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{taskLinksError}</div>
                  : taskLinks.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No active linked tasks were found.</p>
                    : <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-sm">
                        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr>
                          <th className="px-3 py-2.5">Task</th><th className="px-3 py-2.5">Collection</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Relationship</th>
                        </tr></thead>
                        <tbody className="divide-y divide-border">
                          {taskLinks.map((link) => <tr key={link.id}>
                            <td className="px-3 py-3"><span className="font-medium">{link.task_title || "Untitled task"}</span><p className="mt-0.5 text-xs text-muted-foreground">Task #{link.task_id}</p></td>
                            <td className="px-3 py-3">{link.collection_name || "—"}{link.collection_id ? <p className="mt-0.5 text-xs text-muted-foreground">Collection #{link.collection_id}</p> : null}</td>
                            <td className="px-3 py-3">{link.task_status || "—"}</td>
                            <td className="px-3 py-3">{String(link.relationship_type || "RELATED_TO").replaceAll("_", " ")}</td>
                          </tr>)}
                        </tbody>
                      </table>
                    </div>}
            </div>
          </section>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Archiving is reversible. Profession records are never permanently deleted from this screen.</p>
    </AdminPageContainer>
  );
}
