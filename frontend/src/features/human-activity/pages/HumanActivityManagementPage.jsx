import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import LoadingProgress from "../../../components/common/LoadingProgress";
import AIProgressIndicator from "../components/AIProgressIndicator";

export default function HumanActivityManagementPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiDomain, setAiDomain] = useState("all");
  const [generatingAI, setGeneratingAI] = useState(false);
  const [progressId, setProgressId] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", visibility: "PRIVATE", domainKey: "personal", primaryManagementType: "", primaryManagementRecordId: "" });
  const [parentManagementRecords, setParentManagementRecords] = useState([]);
  const MANAGEMENT_OPTIONS = [["professions","profession","Profession"],["roles","role","Role"],["designations","designation","Designation"],["skills","skill","Skill"],["expertise","expertise","Expertise"],["categories","category","Category"],["responsibilities","responsibility","Responsibility"],["departments","department","Department"],["businesses","business","Business"],["industries","industry","Industry"],["requirements","requirement","Requirement"],["goals","goal","Goal"],["objectives","objective","Objective"],["projects","project","Project"],["clients","client","Client"],["processes","process","Process"],["workflows","workflow","Workflow"],["locations","location","Location"],["resources","resource","Resource"],["tools","tool","Tool"]];

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest("/task-collections?page=1&limit=100");
      setCollections(Array.isArray(result?.data) ? result.data : []);
    } catch (requestError) {
      setError(requestError.message || "Unable to load collections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCollections(); }, [loadCollections]);

  useEffect(() => {
    let active = true;
    async function loadParentRecords() {
      if (!form.primaryManagementType) { setParentManagementRecords([]); return; }
      try {
        const selected = MANAGEMENT_OPTIONS.find(item => item[1] === form.primaryManagementType);
        const result = await apiRequest(`/classifications/${selected[0]}?page=1&limit=100&status=ACTIVE`);
        if (!active) return;
        const rows = Array.isArray(result?.data) ? result.data : [];
        setParentManagementRecords(rows.filter(record => {
          let attrs = record.attributes_json || {};
          if (typeof attrs === "string") { try { attrs = JSON.parse(attrs); } catch { attrs = {}; } }
          return attrs.domainKey === form.domainKey;
        }));
      } catch { if (active) setParentManagementRecords([]); }
    }
    loadParentRecords();
    return () => { active = false; };
  }, [form.domainKey, form.primaryManagementType]);

  async function generateCollectionWithAI(event) {
    event.preventDefault();
    if (generatingAI) return;
    setGeneratingAI(true);
    const nextProgressId = globalThis.crypto?.randomUUID?.() || null;
    setProgressId(nextProgressId);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/task-collections/ai-structures/generate", {
        method: "POST",
        body: { instruction: aiInstruction.trim() || undefined, domain: aiDomain, progressId: nextProgressId },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to generate the collection.");

      const data = result.data || {};
      if (data.needsClarification) {
        setNotice(data.question || "Main AI needs more details before it can create collections.");
        return;
      }

      const createdCount = Array.isArray(data.created) ? data.created.length : 0;
      const skippedCount = Array.isArray(data.skipped) ? data.skipped.length : 0;
      const failedCount = Array.isArray(data.failed) ? data.failed.length : 0;
      const duplicateMessage = skippedCount > 0 ? ` Skipped ${skippedCount} duplicate(s).` : "";
      const failureMessage = failedCount > 0 ? ` Failed: ${failedCount}.` : "";
      setNotice(`AI generated ${createdCount} collection(s) in one request.${duplicateMessage}${failureMessage} Open any collection to generate its internal details separately.`);
      setAiInstruction("");
      setShowAIGenerator(false);
      await loadCollections();
    } catch (requestError) {
      setError(requestError.message || "Unable to generate the collection.");
    } finally {
      setGeneratingAI(false);
      setProgressId(null);
    }
  }

  async function createCollection(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/task-collections", {
        method: "POST",
        body: { name: form.name.trim(), description: form.description.trim(), visibility: form.visibility, domainKey: form.domainKey, primaryManagementType: form.primaryManagementType || null, primaryManagementRecordId: form.primaryManagementRecordId ? Number(form.primaryManagementRecordId) : null },
      });
      if (!result?.success) throw new Error(result?.message || "Unable to create collection.");
      setForm({ name: "", description: "", visibility: "PRIVATE", domainKey: "personal", primaryManagementType: "", primaryManagementRecordId: "" });
      setShowForm(false);
      setNotice("Collection created successfully.");
      await loadCollections();
    } catch (requestError) {
      setError(requestError.message || "Unable to create collection.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPageContainer>
      <PageHeader
        title="Human Activity Management"
        description="Organize the different kinds of work people do. Each collection can contain categories, variations and individual tasks."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setShowAIGenerator((value) => !value); setShowForm(false); }}
              className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/15">
              {showAIGenerator ? "Close AI Generator" : "✦ Generate with AI"}
            </button>
            <button type="button" onClick={() => { setShowForm((value) => !value); setShowAIGenerator(false); }}
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90">
              {showForm ? "Close" : "Create Manually"}
            </button>
          </div>
        }
      />

      {notice && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      {showAIGenerator && (
        <form onSubmit={generateCollectionWithAI} className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-lg text-primary">✦</span>
              <div>
                <h2 className="text-base font-semibold text-foreground">Generate Collection with Main AI</h2>
                <p className="text-sm text-muted-foreground">Optionally limit the activity area. Leave this blank and AI will generate the complete set of useful Human Activity collections in one request.</p>
              </div>
            </div>
          </div>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Generate domain
            <select value={aiDomain} onChange={event => setAiDomain(event.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5">
              <option value="all">All domains</option><option value="personal">Personal</option><option value="professional">Professional</option><option value="it">IT</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Optional scope (optional)
            <textarea value={aiInstruction} onChange={(event) => setAiInstruction(event.target.value)}
              rows={4} maxLength={4000}
              placeholder="Example: Focus only on professional and business activities. Leave blank for all human-activity areas."
              className="w-full rounded-xl border border-border bg-background px-3 py-3 outline-none focus:border-primary" />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-xs text-muted-foreground">One request generates top-level collections for the selected domain. Every collection is tagged Personal, Professional or IT. Categories, Variations, Tasks, Context, Schedule and Activity Logs are generated later inside a selected Collection. Autonomy settings still apply.</p>
            <button type="submit" disabled={generatingAI}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
              {generatingAI ? "Generating..." : aiInstruction.trim() ? "✦ Generate Collections for Scope" : "✦ Generate All-Domain Collections"}
            </button>
          </div>
          <AIProgressIndicator active={generatingAI} progressId={progressId} label="AI is generating Human Activity Collections" />
        </form>
      )}

      {showForm && (
        <form onSubmit={createCollection} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div>
            <h2 className="text-base font-semibold text-foreground">New collection</h2>
            <p className="mt-1 text-sm text-muted-foreground">Example: Personal Life, Office Work, Software Development, Business Operations.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-foreground">
              Collection name
              <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                maxLength={100} required placeholder="e.g. Professional Work"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">
              Domain
              <select value={form.domainKey} onChange={(event) => setForm(current => ({ ...current, domainKey: event.target.value, primaryManagementType: "", primaryManagementRecordId: "" }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
                <option value="personal">Personal</option><option value="professional">Professional</option><option value="it">IT</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-foreground">
              Primary Management (optional)
              <select value={form.primaryManagementType} onChange={(event) => setForm(current => ({ ...current, primaryManagementType: event.target.value, primaryManagementRecordId: "" }))} className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
                <option value="">Domain root — no Management parent</option>
                {MANAGEMENT_OPTIONS.map(([,key,label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            {form.primaryManagementType && <label className="space-y-1.5 text-sm font-medium text-foreground md:col-span-2">
              Parent Management record
              <select value={form.primaryManagementRecordId} onChange={(event) => setForm(current => ({ ...current, primaryManagementRecordId: event.target.value }))} required className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
                <option value="">Select existing {form.primaryManagementType}</option>
                {parentManagementRecords.map(record => <option key={record.id} value={record.id}>{record.name}</option>)}
              </select>
              {parentManagementRecords.length === 0 && <span className="block text-xs font-normal text-muted-foreground">No active records found for this domain. Generate or add a matching Management record first.</span>}
            </label>}
            <label className="space-y-1.5 text-sm font-medium text-foreground">
              Visibility
              <select value={form.visibility} onChange={(event) => setForm((current) => ({ ...current, visibility: event.target.value }))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary">
                <option value="PRIVATE">Private</option>
                <option value="WORKSPACE">Workspace</option>
                <option value="SHARED">Shared</option>
                <option value="PUBLIC">Public</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            Description
            <textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              rows={3} maxLength={2000} placeholder="What kind of human work belongs in this collection?"
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary" />
          </label>
          <div className="flex justify-end">
            <button type="submit" disabled={saving || !form.name.trim()}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? "Creating..." : "Save Collection"}
            </button>
          </div>
        </form>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-foreground">My Collections</h2>
            <p className="text-sm text-muted-foreground">Collections are the top-level groups for human activities.</p>
          </div>
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">{collections.length} collections</span>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-border bg-card p-6"><LoadingProgress label="Loading Human Activity Collections" estimateSeconds={7} /></div>
        ) : collections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-2xl">▤</div>
            <h3 className="font-semibold text-foreground">No collections yet</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Create your first collection to start organizing activities by area of life or work.</p>
            <button type="button" onClick={() => setShowForm(true)} className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Create your first collection</button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {collections.map((collection) => (
              <Link key={collection.id} to={`/admin/human-activity/collections/${collection.id}`}
                className="block rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-xl text-primary">▤</div>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{String(collection.domain_key || "UNASSIGNED").toUpperCase()}</span>
                </div>
                <h3 className="mt-4 font-semibold text-foreground">{collection.name}</h3>
                <p className="mt-1 min-h-10 text-sm text-muted-foreground">{collection.description || "No description added."}</p>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>{collection.primary_management_type ? `${collection.primary_management_type} #${collection.primary_management_record_id}` : "Domain root"} · {collection.visibility || "PRIVATE"}</span>
                  <span>Created {collection.created_at ? new Date(collection.created_at).toLocaleDateString() : "—"}</span>
                </div>
                <p className="mt-3 text-xs font-semibold text-primary">Manage categories & variations →</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </AdminPageContainer>
  );
}
