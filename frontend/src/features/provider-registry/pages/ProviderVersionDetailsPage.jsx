import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";

const pretty = (value) => JSON.stringify(value || {}, null, 2);

export default function ProviderVersionDetailsPage() {
  const { providerId, versionId } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [draft, setDraft] = useState("{}");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(providerId) + "/versions/" + encodeURIComponent(versionId) + "/details");
      if (!result?.success) throw new Error(result?.message || "Unable to load Version details.");
      setRecord(result.data);
      setDraft(pretty(result.data.details || {}));
    } catch (err) { setError(err.message || "Unable to load Version details."); }
  }, [providerId, versionId]);

  useEffect(() => { load(); }, [load]);

  async function generate() {
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(providerId) + "/versions/" + encodeURIComponent(versionId) + "/details/generate-preview", {
        method: "POST", body: { instructions }
      });
      if (!result?.success) throw new Error(result?.message || "Generation failed.");
      setDraft(pretty(result.data.details));
      setNotice("New draft generated. Review/edit it, then select Save Details. Database is unchanged until you save.");
    } catch (err) { setError(err.message || "Generation failed."); }
    finally { setBusy(false); }
  }

  async function save() {
    let details;
    try {
      details = JSON.parse(draft);
      if (!details || typeof details !== "object" || Array.isArray(details)) throw new Error();
    } catch { setError("Details must be a valid JSON object. Correct the JSON before saving."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await apiRequest("/provider-registry/" + encodeURIComponent(providerId) + "/versions/" + encodeURIComponent(versionId) + "/details", {
        method: "PUT", body: { details, generationStatus: "UNVERIFIED", changeType: record?.details ? "REGENERATED" : "GENERATED" }
      });
      if (!result?.success) throw new Error(result?.message || "Unable to save details.");
      setRecord(result.data); setDraft(pretty(result.data.details));
      setNotice("Version details saved in the database. Verification remains UNVERIFIED until checked against official sources.");
    } catch (err) { setError(err.message || "Unable to save details."); }
    finally { setBusy(false); }
  }

  const sections = [
    ["Overview", "overview"],
    ["API & Endpoints", "api"],
    ["API Binding & Schemas", "bindings"],
    ["Documentation", "documentation"],
    ["Setup & Environment", "setup"],
    ["Compatibility", "compatibility"],
    ["Verification & Unknowns", "verification"]
  ];

  return <AdminPageContainer>
    <div className="space-y-4">
      <button type="button" onClick={() => navigate(-1)} className="rounded-lg border border-border px-3 py-2 text-sm">← Back to Version List</button>
      <PageHeader title="Version Full Details" description="API documentation, bindings, schemas, setup, compatibility and verification information." />
      {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}
      {!record ? <p className="text-sm text-muted-foreground">Loading Version details...</p> : <>
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs uppercase text-muted-foreground">{record.provider.name} · {record.version.version_type}</p><h2 className="text-xl font-semibold">{record.version.display_name}</h2><p className="text-sm text-muted-foreground">{record.version.version_key}</p></div>
            <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-700">{record.generationStatus}</span>
          </div>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <p>Availability: {record.version.availability_status}</p><p>Running: {record.version.running_status}</p>
            <p>Integration: {record.version.integration_status || "Not reported"}</p><p>Source verification: {record.version.source_verification_status}</p>
            <p className="break-all">Documentation: {record.version.documentation_url || "Not supplied"}</p><p className="break-all">Source: {record.version.source_url || "Not supplied"}</p>
            <p>Generated: {record.generatedAt || "Not generated"}</p><p>Last updated: {record.updatedAt || "Not saved"}</p>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div><h2 className="font-semibold">Generate Details</h2><p className="text-xs text-muted-foreground">AI creates a draft from its available knowledge. It does not perform live web research or test the API. Unknown facts must remain marked unknown.</p></div>
          <label className="block text-sm">Additional instructions (optional)
            <textarea className="mt-1 w-full rounded-lg border border-border bg-background p-3 text-sm" rows={2} maxLength={500} value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="Example: Focus on REST endpoints, SDK methods and request/response binding." />
          </label>
          <button type="button" disabled={busy || !record.canGenerateDetails} onClick={generate} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Working..." : "Regenerate Details"}</button>
          {!record.canGenerateDetails && <p className="text-xs text-muted-foreground">Only the Provider owner or Master Admin can generate details for this Version.</p>}{record.canGenerateDetails && !record.canEdit && <p className="text-xs text-muted-foreground">Master Admin can generate and save details for this shared Version. All changes remain in the catalogue documentation only; no provider is activated.</p>}
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div><h2 className="font-semibold">Details Editor</h2><p className="text-xs text-muted-foreground">Edit the generated JSON below. Save Details stores it against this exact Version and keeps a history snapshot.</p></div>
          <div className="grid gap-2 md:grid-cols-2">{sections.map(([label,key]) => <div key={key} className="rounded-lg bg-muted/50 p-3"><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted-foreground">{key}</p></div>)}</div>
          <textarea aria-label="Version details JSON editor" spellCheck={false} className="min-h-[560px] w-full rounded-lg border border-border bg-background p-3 font-mono text-xs" value={draft} onChange={event => setDraft(event.target.value)} />
          <div className="flex flex-wrap gap-2"><button type="button" disabled={busy || !record.canEdit} onClick={save} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving..." : "Save Details to Database"}</button><button type="button" onClick={() => setDraft(pretty(record.details || {}))} className="rounded-lg border border-border px-4 py-2 text-sm">Discard Unsaved Changes</button></div>
        </section>

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">Generation / Update History</h2>
          {record.history?.length ? <div className="mt-3 space-y-2">{record.history.map(item => <div key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/50 p-3 text-sm"><span>{item.change_type} · {item.generation_status}</span><span className="text-xs text-muted-foreground">{item.created_at}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No saved history yet.</p>}
        </section>
        <p className="text-xs text-muted-foreground">Security: API keys and secrets must never be entered here. Saving documentation does not enable, activate, or deploy a Provider or model.</p>
      </>}
    </div>
  </AdminPageContainer>;
}
