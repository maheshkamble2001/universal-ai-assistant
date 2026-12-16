import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/apiClient";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const MANAGEMENTS = {
  role: ["Role Management", "Human Identity", "roles", "Manage roles people perform within professions, teams and organisations."],
  designation: ["Designation Management", "Human Identity", "designations", "Manage professional designations and position titles."],
  skill: ["Skill Management", "Human Identity", "skills", "Manage skills and capabilities that describe what a person can do."],
  expertise: ["Expertise Management", "Human Identity", "expertise", "Manage areas and levels of specialist expertise."],
  category: ["Category Management", "Work", "categories", "Manage work categories used to organise activities and responsibilities."],
  responsibility: ["Responsibility Management", "Work", "responsibilities", "Manage responsibilities associated with work, roles and teams."],
  department: ["Department Management", "Work", "departments", "Manage organisational departments and functional units."],
  business: ["Business Management", "Work", "businesses", "Manage business types and business entities in the work classification."],
  industry: ["Industry Management", "Work", "industries", "Manage industries and sectors in which work is performed."],
  requirement: ["Requirement Management", "Purpose & Requirement", "requirements", "Manage needs, constraints and requirements that drive work."],
  goal: ["Goal Management", "Purpose & Requirement", "goals", "Manage desired outcomes and measurable goals."],
  objective: ["Objective Management", "Purpose & Requirement", "objectives", "Manage specific objectives that contribute to goals."],
  project: ["Project Management", "Purpose & Requirement", "projects", "Manage projects that organise work toward defined outcomes."],
  client: ["Client Management", "Purpose & Requirement", "clients", "Manage clients and stakeholders associated with work."],
  process: ["Process Management", "Execution", "processes", "Manage repeatable processes used to complete work."],
  workflow: ["Workflow Management", "Execution", "workflows", "Manage workflows and their connected execution steps."],
  location: ["Location Management", "Execution", "locations", "Manage physical and virtual locations where work happens."],
  resource: ["Resource Management", "Execution", "resources", "Manage resources required to perform work."],
  tool: ["Tool Management", "Execution", "tools", "Manage tools and applications used during execution."],
};
const IT_MANAGEMENT_FLOW_SUMMARIES = {
  role: "IT function → ownership and decision scope → role validation → link to existing professions, responsibilities, skills and processes.",
  designation: "Recognized IT title → career level → distinguish title from role/profession → link to existing roles and departments.",
  skill: "Assessable IT capability → skill domain → observable application → link to existing professions, roles, expertise and tools.",
  expertise: "Deep IT specialization → technical boundary and depth → broader than one skill → link to skills, professions and industries.",
  category: "IT work domain → development/infrastructure/security/data/AI/QA/operations → category validation → link to departments and workflows.",
  responsibility: "IT accountability → ownership and expected outcome → distinguish from task/role → link to roles, departments and processes.",
  department: "IT organizational function → service boundary → department validation → link to roles, responsibilities, processes and resources.",
  business: "IT business model/service line → value delivery → no fabricated company identities → link to industries, clients and projects.",
  industry: "IT sector/subsector → technology market taxonomy → avoid business/tool duplicates → link to professions and businesses.",
  requirement: "IT need → functional/non-functional/security/data/operations → verifiable requirement → link to goals, projects and processes.",
  goal: "IT outcome → measurable impact → broader than objective → link to objectives, requirements and projects.",
  objective: "Measurable IT result → metric/target → distinguish from goal/task → link to goals, projects and requirements.",
  project: "Reusable IT project type → scope and outcome → no fabricated real project → link to clients, goals, requirements and delivery resources.",
  client: "IT client/stakeholder segment → engagement context → no fabricated personal data → link to business types and projects.",
  process: "Repeatable IT lifecycle/operations process → trigger, owner, controls and outcome → distinguish from workflow/task → link to roles and tools.",
  workflow: "End-to-end IT execution path → ordered stages and handoffs → distinguish from single process/task → link to processes and tools.",
  location: "IT work/infrastructure location type → office/remote/data center/cloud region/DR → no invented addresses → link to projects and resources.",
  resource: "IT delivery/operations resource → people/compute/storage/data/environment/license → no secrets → link to projects, processes and tools.",
  tool: "Real IT tool/platform → primary purpose and ecosystem → accurate product names → link to skills, roles, processes and projects."
};
const EMPTY = { name: "", code: "", description: "", parentId: "" };
const DOMAIN_DEFAULTS = {
  personal: { label: "Personal", scope: "Personal-life records only: self-development, learning, household and family activity concepts, wellbeing routines, personal goals, budgeting concepts, personal projects and daily-life execution. Do not invent private facts, medical details, account data, real names or addresses.", rules: "Use practical personal-life terminology; avoid assumptions about sensitive personal attributes; never invent private people, addresses, medical details, account data or credentials; keep records reusable across cultures." },
  professional: { label: "Professional", scope: "Professional-domain records only: occupations, roles, designations, skills, expertise, organizations, industries, business models, clients, responsibilities, goals, projects, requirements, processes, workflows, resources and tools. Include all industries, not only IT.", rules: "Use globally recognized professional terminology; distinguish profession, role, designation, skill and expertise; do not invent real companies, clients, people, private contacts or credentials; support multiple industries and employment models." },
  it: { label: "IT", scope: "IT industry only: software engineering, IT services, cloud, DevOps, cybersecurity, data engineering, AI/ML, QA, networking, databases, enterprise applications and IT support. Include globally relevant enterprise and startup contexts; exclude unrelated non-IT domains.", rules: "Generate authentic IT-related records using recognized terminology; use accurate technology names; distinguish concepts, skills, roles, tools, processes and job titles; do not invent companies, people, addresses, credentials or standards." },

};
const DOMAIN_PARENT_MANAGEMENTS = {
  personal: { profession: [], role: ["profession"], designation: ["role"], skill: ["profession", "role"], expertise: ["skill"], category: [], responsibility: ["role"], department: ["business"], business: ["industry"], industry: [], requirement: ["goal", "project"], goal: [], objective: ["goal"], project: ["goal", "objective"], client: ["business"], process: ["responsibility"], workflow: ["process"], location: ["project"], resource: ["project", "process"], tool: ["skill", "process"] },
  professional: { profession: ["industry"], role: ["profession"], designation: ["role"], skill: ["profession", "role"], expertise: ["skill"], category: ["industry", "department"], responsibility: ["role", "department"], department: ["business"], business: ["industry"], industry: [], requirement: ["project", "goal"], goal: ["project"], objective: ["goal"], project: ["client"], client: ["business"], process: ["department"], workflow: ["process"], location: ["department", "project"], resource: ["project", "department"], tool: ["process", "department"] },
  it: { profession: ["industry"], role: ["profession"], designation: ["role"], skill: ["profession", "role"], expertise: ["skill"], category: ["industry", "department"], responsibility: ["role", "department"], department: ["business"], business: ["industry"], industry: [], requirement: ["project", "goal"], goal: ["project"], objective: ["goal"], project: ["client"], client: ["business"], process: ["department"], workflow: ["process"], location: ["department", "project"], resource: ["project", "department"], tool: ["process", "department"] },
};

export default function ClassificationCollectionManagementPage({ managementKey }) {
  const config = MANAGEMENTS[managementKey];
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationParentId, setGenerationParentId] = useState("");
  const [generationDomain, setGenerationDomain] = useState("it");
  const [generationCount, setGenerationCount] = useState(15);
  const [generationScope, setGenerationScope] = useState("IT industry only: software engineering, IT services, cloud, DevOps, cybersecurity, data engineering, AI/ML, QA, networking, databases, enterprise applications and IT support. Include globally relevant enterprise and startup contexts; exclude unrelated non-IT domains.");
  const [requiredFields, setRequiredFields] = useState("name, description");
  const [optionalFields, setOptionalFields] = useState("code");
  const [qualityRules, setQualityRules] = useState("Generate only authentic IT-related records; use recognized industry terminology and accurate technology names; keep each record specific to its Management; avoid duplicates and neighboring classifications; distinguish concepts, skills, roles, tools, processes and job titles; do not invent companies, people, addresses, credentials or standards.");
  const [relationshipInstructions, setRelationshipInstructions] = useState("Link to a parent only when a valid parent is selected. Do not invent IDs or change existing linked records.");
  const [generationInstruction, setGenerationInstruction] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [taskLinksFor, setTaskLinksFor] = useState(null);
  const [taskLinks, setTaskLinks] = useState([]);
  const [taskLinksLoading, setTaskLinksLoading] = useState(false);
  const [taskLinksError, setTaskLinksError] = useState("");

  const loadItems = useCallback(async () => {
    if (!config) return;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: "1", limit: "100", status });
      if (search.trim()) query.set("search", search.trim());
      const result = await apiRequest(`/classifications/${config[2]}?${query.toString()}`);
      if (!result?.success || !Array.isArray(result.data)) throw new Error(result?.message || `Unable to load ${config[0]} records.`);
      setItems(result.data);
    } catch (err) { setError(err.message || "Unable to load records."); }
    finally { setLoading(false); }
  }, [config, search, status]);

  useEffect(() => { loadItems(); }, [loadItems]);

  if (!config) return <AdminPageContainer><PageHeader title="Management" description="The requested management page is not configured." /></AdminPageContainer>;

  function openCreate() { setEditingId(null); setForm(EMPTY); setShowForm(true); setError(""); setNotice(""); }
  function openEdit(item) { setEditingId(item.id); setForm({ name: item.name || "", code: item.code || "", description: item.description || "", parentId: item.parent_id ? String(item.parent_id) : "" }); setShowForm(true); setError(""); setNotice(""); }

  async function saveRecord(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const url = editingId ? `/classifications/${config[2]}/${editingId}` : `/classifications/${config[2]}`;
      const result = await apiRequest(url, { method: editingId ? "PATCH" : "POST", body: { ...form, parentId: form.parentId || null } });
      if (!result?.success) throw new Error(result?.message || "Unable to save record.");
      setNotice(editingId ? `${form.name} updated successfully.` : `${form.name} created successfully.`);
      setShowForm(false); setEditingId(null); setForm(EMPTY);
      await loadItems();
    } catch (err) { setError(err.message || "Unable to save record."); }
    finally { setSaving(false); }
  }

  async function generateRecords() {
    if (generating || !config) return;
    setGenerating(true); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/classifications/types/${encodeURIComponent(managementKey)}/records/generate`, {
        method: "POST",
        body: {
          count: generationCount, responseLanguage: "auto", parentId: generationParentId || null, domain: generationDomain,
          instruction: generationInstruction,
          specification: {
            scope: generationScope,
            requiredFields: requiredFields.split(",").map(value => value.trim()).filter(Boolean),
            optionalFields: optionalFields.split(",").map(value => value.trim()).filter(Boolean),
            qualityRules: qualityRules.split("\n").map(value => value.trim()).filter(Boolean),
            relationshipInstructions,
          },
        },
      });
      if (!result?.success) throw new Error(result?.message || "AI record generation failed.");
      const data = result.data || {};
      setNotice(`AI generated ${data.generatedCount || 0} records: ${data.savedCount || 0} saved, ${data.relationshipCreatedCount || 0} relationships linked and ${data.skippedCount || 0} duplicates or invalid suggestions skipped.`);
      await loadItems();
    } catch (err) { setError(err.message || "AI record generation failed."); }
    finally { setGenerating(false); }
  }

  async function openTaskLinks(item) {
    setTaskLinksFor(item);
    setTaskLinks([]);
    setTaskLinksError("");
    setTaskLinksLoading(true);
    try {
      const result = await apiRequest(`/classifications/${config[2]}/${item.id}/task-links`);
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

  async function changeStatus(item, nextStatus) {
    setBusyId(item.id); setError(""); setNotice("");
    try {
      const result = nextStatus === "ARCHIVED"
        ? await apiRequest(`/classifications/${config[2]}/${item.id}`, { method: "DELETE" })
        : await apiRequest(`/classifications/${config[2]}/${item.id}`, { method: "PATCH", body: { status: "ACTIVE" } });
      if (!result?.success) throw new Error(result?.message || "Unable to update record status.");
      setNotice(`${item.name} ${nextStatus === "ACTIVE" ? "reactivated" : "archived"}.`);
      await loadItems();
    } catch (err) { setError(err.message || "Unable to update record."); }
    finally { setBusyId(null); }
  }

  return (
    <AdminPageContainer>
      <PageHeader title={config[0]} description={config[3]} actions={<div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => document.getElementById("ai-generation-specifications")?.scrollIntoView({ behavior: "smooth", block: "center" })} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold">AI Specifications</button><button type="button" onClick={openCreate} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">+ Add {config[0].replace(" Management", "")}</button></div>} />
      <section className="mb-3 rounded-xl border border-border bg-muted/30 p-3">
        <h2 className="text-sm font-semibold">{DOMAIN_DEFAULTS[generationDomain].label} Management Flow</h2>
        <p className="mt-1 text-sm text-muted-foreground">{generationDomain === "it" ? (IT_MANAGEMENT_FLOW_SUMMARIES[managementKey] || "Identify IT domain → classify the record → validate its Management type → link only verified existing records.") : DOMAIN_DEFAULTS[generationDomain].scope}</p>
        <p className="mt-1 text-sm text-muted-foreground">Primary parent Management: {(DOMAIN_PARENT_MANAGEMENTS[generationDomain][managementKey] || []).length ? DOMAIN_PARENT_MANAGEMENTS[generationDomain][managementKey].join(", ") : "Domain root"}.</p>
        <p className="mt-1 text-xs text-muted-foreground">No direct User relationship is created. Existing records and their relationships are never rewritten.</p>
      </section>
      <section id="ai-generation-specifications" className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-semibold">AI Generation Specifications</h2><p className="text-xs text-muted-foreground">Choose Personal, Professional or IT. The selected domain controls AI scope, hierarchy guidance and relationship validation. Up to 100 records are generated in safe batches.</p></div>
          <button type="button" onClick={generateRecords} disabled={generating || loading} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{generating ? "Generating..." : "✦ Generate with AI"}</button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">Generation Domain
            <select value={generationDomain} onChange={event => { const nextDomain = event.target.value; setGenerationDomain(nextDomain); setGenerationScope(DOMAIN_DEFAULTS[nextDomain].scope); setQualityRules(DOMAIN_DEFAULTS[nextDomain].rules); setRelationshipInstructions("Link only to verified existing records in the selected domain. Never create direct User relationships or modify linked records."); }} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="personal">Personal</option><option value="professional">Professional</option><option value="it">IT</option></select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">Number of records (1–100)
            <input type="number" min="1" max="100" value={generationCount} onChange={event => setGenerationCount(Math.min(100, Math.max(1, Number(event.target.value) || 1)))} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">Parent record (optional)
            <select value={generationParentId} onChange={event => setGenerationParentId(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="">No parent</option>{items.filter(item => item.status === "ACTIVE").map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">Generation scope
            <textarea rows="2" value={generationScope} onChange={event => setGenerationScope(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">Required fields (comma-separated)
            <input value={requiredFields} onChange={event => setRequiredFields(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">Optional fields (comma-separated)
            <input value={optionalFields} onChange={event => setOptionalFields(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">Quality rules (one per line)
            <textarea rows="3" value={qualityRules} onChange={event => setQualityRules(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium">Relationship instructions
            <textarea rows="3" value={relationshipInstructions} onChange={event => setRelationshipInstructions(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">Additional AI instructions
            <textarea rows="2" value={generationInstruction} onChange={event => setGenerationInstruction(event.target.value)} placeholder={`Specific instructions for ${config[0]}...`} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
          </label>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Existing records are preserved. Duplicate names are skipped. No direct User relationship is created. Only verified, allowed Management relationships are saved; cross-domain links are rejected when the target has domain metadata.</p>
      </section>
      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}
      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      {showForm && <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">{editingId ? "Edit" : "Create"} {config[0].replace(" Management", "")}</h2><button type="button" onClick={() => setShowForm(false)} className="text-sm text-muted-foreground">Cancel</button></div>
        <form onSubmit={saveRecord} className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">Name *<input required minLength={2} maxLength={150} value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" /></label>
          <label className="space-y-1.5 text-sm font-medium">Code (optional)<input maxLength={80} value={form.code} onChange={event => setForm(current => ({ ...current, code: event.target.value }))} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" /></label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">Description<textarea rows={3} maxLength={4000} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" /></label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">Parent record (optional)<select value={form.parentId} onChange={event => setForm(current => ({ ...current, parentId: event.target.value }))} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="">No parent</option>{items.filter(item => item.status === "ACTIVE" && String(item.id) !== String(editingId || "")).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><span className="text-xs text-muted-foreground">Choose an existing record in this Management. Parent-child cycles are rejected by the backend.</span></label>
          <div className="flex justify-end md:col-span-2"><button type="submit" disabled={saving || form.name.trim().length < 2} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Create Record"}</button></div>
        </form>
      </section>}
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <label className="space-y-1.5 text-sm font-medium">Search<input value={search} onChange={event => setSearch(event.target.value)} placeholder={`Search ${config[0].replace(" Management", "").toLowerCase()} records...`} className="w-full rounded-lg border border-border bg-background px-3 py-2.5" /></label>
          <label className="space-y-1.5 text-sm font-medium">Status<select value={status} onChange={event => setStatus(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5"><option value="ACTIVE">Active</option><option value="ARCHIVED">Inactive</option><option value="ALL">All</option></select></label>
        </div>
      </section>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3"><div><h2 className="font-semibold">{config[0].replace(" Management", "")} Directory</h2><p className="text-xs text-muted-foreground">Unlinked personal records can be edited or archived. Records referenced by another table are protected; system records remain read-only.</p></div><span className="text-xs text-muted-foreground">{items.length} records</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Description</th><th className="px-4 py-3">Task Links</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y divide-border">
          {loading ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Loading records...</td></tr> : items.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No records found. Add the first record to begin.</td></tr> : items.map(item => <tr key={item.id} className="hover:bg-muted/30"><td className="px-4 py-3 font-medium">{item.name}<p className="mt-1 text-xs text-muted-foreground">{item.slug}</p></td><td className="px-4 py-3">{item.code || "—"}</td><td className="max-w-lg px-4 py-3 text-muted-foreground">{item.description || "—"}</td><td className="px-4 py-3 text-xs">{Number(item.task_link_count || 0) > 0 ? <button type="button" onClick={() => openTaskLinks(item)} className="font-medium text-primary underline underline-offset-2">{item.task_link_count} linked task{Number(item.task_link_count) === 1 ? "" : "s"}</button> : <span className="text-muted-foreground">No task links</span>}</td><td className="px-4 py-3 text-xs">{item.visibility_scope === "SYSTEM" ? "System" : item.source || "Manual"}</td><td className="px-4 py-3"><div className="flex flex-wrap items-center gap-2">{item.visibility_scope !== "SYSTEM" && item.has_references && <span title="This record is linked from another classification table and is protected." className="rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">Linked · Protected ({item.reference_count || 0})</span>}{item.visibility_scope !== "SYSTEM" && !item.has_references && item.status !== "ARCHIVED" && <><button type="button" onClick={() => openEdit(item)} className="rounded-md border border-border px-2.5 py-1.5 text-xs">Edit</button><button type="button" disabled={busyId === item.id} onClick={() => changeStatus(item, "ARCHIVED")} className="rounded-md border border-border px-2.5 py-1.5 text-xs text-destructive disabled:opacity-50">Archive</button></>}{item.visibility_scope !== "SYSTEM" && !item.has_references && item.status === "ARCHIVED" && <button type="button" disabled={busyId === item.id} onClick={() => changeStatus(item, "ACTIVE")} className="rounded-md border border-border px-2.5 py-1.5 text-xs disabled:opacity-50">Reactivate</button>}</div></td></tr>)}
        </tbody></table></div>
      </section>
      {taskLinksFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setTaskLinksFor(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="classification-task-links-title" className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-border p-4">
              <div>
                <h2 id="classification-task-links-title" className="font-semibold text-foreground">Tasks linked to {taskLinksFor.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">Active Task Classification Links for this {config[0].replace(" Management", "")} record.</p>
              </div>
              <button type="button" onClick={() => setTaskLinksFor(null)} className="rounded-md border border-border px-3 py-1.5 text-sm">Close</button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-4">
              {taskLinksLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading linked tasks...</p>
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
      <p className="text-xs text-muted-foreground">Archive is reversible. Records are preserved and are not permanently deleted.</p>
    </AdminPageContainer>
  );
}
