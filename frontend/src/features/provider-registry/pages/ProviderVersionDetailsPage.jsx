import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";

const GROUPS = [
  { key: "overview", title: "1. Overview", fields: [
    { key: "overviewText", label: "Provider Version Overview", kind: "string", help: "या Version ची ओळख आणि मुख्य उद्देश." },
    { key: "usage", label: "Usage / Provider काय करू शकतो", kind: "string", help: "Provider ची प्रत्यक्ष कामे व क्षमता — उदा. text generation, coding, reasoning, summarization, translation इत्यादी (फक्त समर्थित असल्यास)." },
    { key: "useCases", label: "Use Cases", kind: "string", help: "हा Provider Version कोणत्या कामांसाठी वापरता येतो." },
    { key: "capabilities", label: "Capabilities", kind: "string", help: "या Version ची documented capabilities." },
    { key: "strengths", label: "Strengths", kind: "string", help: "पुराव्यावर आधारित फायदे आणि जमेच्या बाजू." },
    { key: "limitations", label: "Limitations", kind: "string", help: "ज्ञात मर्यादा, अटी आणि अजून पडताळायची माहिती." }
  ] },
  { key: "api", title: "2. API & Endpoints", fields: [
    { key: "baseUrl", label: "API Base URL", kind: "string" }, { key: "apiVersion", label: "API Version", kind: "string" },
    { key: "endpoints", label: "प्रत्येक API Endpoint", kind: "item" }, { key: "authentication", label: "Authentication पद्धती", kind: "item" },
    { key: "headers", label: "HTTP Headers", kind: "item" }, { key: "queryParameters", label: "Query Parameters", kind: "item" },
    { key: "requestParameters", label: "Request Parameters", kind: "item" }
  ] },
  { key: "bindings", title: "3. SDK, Methods & Schemas", fields: [
    { key: "sdkPackages", label: "SDK Packages (एकावेळी एक)", kind: "item" }, { key: "methods", label: "SDK Methods (एकावेळी एक)", kind: "item" },
    { key: "parameterMappings", label: "Parameter Mappings", kind: "item" }, { key: "requestSchema", label: "Request Schema", kind: "object" },
    { key: "responseSchema", label: "Response Schema", kind: "object" }, { key: "examples", label: "Code / Request Examples", kind: "item" }
  ] },
  { key: "documentation", title: "4. Documentation", fields: [
    { key: "officialUrls", label: "Official Documentation URLs", kind: "item" }, { key: "setupGuide", label: "Setup Guide Steps", kind: "item" },
    { key: "examples", label: "Documentation Examples", kind: "item" }, { key: "errorCodes", label: "Error Codes", kind: "item" },
    { key: "rateLimits", label: "Rate Limits", kind: "object" }, { key: "pricing", label: "Pricing Information", kind: "object" }
  ] },
  { key: "setup", title: "5. Setup & Environment", fields: [
    { key: "installCommands", label: "Install Commands", kind: "item" }, { key: "environmentVariables", label: "Environment Variables", kind: "item" },
    { key: "configuration", label: "Configuration", kind: "object" }, { key: "prerequisites", label: "Prerequisites", kind: "item" },
    { key: "stepByStep", label: "Setup Steps", kind: "item" }
  ] },
  { key: "compatibility", title: "6. Compatibility", fields: [
    { key: "languages", label: "Supported Languages", kind: "item" }, { key: "runtimeRequirements", label: "Runtime Requirements", kind: "item" },
    { key: "supportedPlatforms", label: "Supported Platforms", kind: "item" }, { key: "dependencies", label: "Dependencies", kind: "item" },
    { key: "notes", label: "Compatibility Notes", kind: "item" }
  ] },
  { key: "verification", title: "7. Verification & Unknowns", fields: [
    { key: "status", label: "Verification Status", kind: "string" }, { key: "sources", label: "Sources", kind: "item" },
    { key: "unknowns", label: "Unknown Information", kind: "item" }, { key: "verificationChecklist", label: "Manual Verification Checklist", kind: "item" },
    { key: "warnings", label: "Warnings", kind: "item" }
  ] }
];

const pretty = value => JSON.stringify(value ?? null, null, 2);
const readField = (details, section, field) => {
  if (section !== "overview") return details?.[section]?.[field];
  const overview = details?.overview;
  if (typeof overview === "string") return field === "overviewText" ? overview : undefined;
  return overview?.[field];
};

function ReadableValue({ value }) {
  if (value === null || value === undefined || value === "") return <span className="text-sm italic text-muted-foreground">माहिती उपलब्ध नाही</span>;
  if (typeof value === "boolean") return <span className="text-sm">{value ? "होय" : "नाही"}</span>;
  if (typeof value === "string") return /^https?:\/\//i.test(value)
    ? <a className="break-all text-sm text-primary underline" href={value} target="_blank" rel="noreferrer">{value}</a>
    : <span className="whitespace-pre-wrap break-words text-sm">{value}</span>;
  if (typeof value === "number") return <span className="text-sm">{value}</span>;
  if (Array.isArray(value)) return value.length
    ? <div className="space-y-2">{value.map((item, index) => <div key={index} className="rounded-lg border border-border/70 bg-background/60 p-3"><p className="mb-1 text-xs text-muted-foreground">नोंद {index + 1}</p><ReadableValue value={item} /></div>)}</div>
    : <span className="text-sm italic text-muted-foreground">माहिती उपलब्ध नाही</span>;
  return <div className="grid gap-2 sm:grid-cols-2">{Object.entries(value).map(([key, child]) => <div key={key} className="min-w-0 rounded-lg bg-muted/40 p-3"><p className="mb-1 text-xs font-semibold">{key.replace(/([A-Z])/g, " $1")}</p><ReadableValue value={child} /></div>)}</div>;
}

export default function ProviderVersionDetailsPage() {
  const { providerId, versionId } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState("");
  const [saving, setSaving] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const base = "/provider-registry/" + encodeURIComponent(providerId) + "/versions/" + encodeURIComponent(versionId) + "/details";

  const load = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest(base);
      if (!result?.success) throw new Error(result?.message || "Unable to load Version details.");
      setRecord(result.data);
      const next = {};
      GROUPS.forEach(group => group.fields.forEach(field => {
        const value = readField(result.data.details, group.key, field.key);
        if (value !== undefined && field.kind !== "item") next[group.key + "." + field.key] = pretty(value);
      }));
      setDrafts(next);
    } catch (err) { setError(err.message || "Unable to load Version details."); }
  }, [base]);

  useEffect(() => { load(); }, [load]);

  async function generate(group, field) {
    const id = group.key + "." + field.key;
    setBusy(id); setError(""); setNotice("");
    try {
      const result = await apiRequest(base + "/field/generate-preview", {
        method: "POST", body: { path: id, instructions }
      });
      if (!result?.success) throw new Error(result?.message || "Generation failed.");
      setDrafts(current => ({ ...current, [id]: pretty(result.data.value) }));
      setNotice(field.label + " साठी स्वतंत्र draft तयार झाला. Save केल्याशिवाय तो database मध्ये जाणार नाही.");
    } catch (err) { setError(err.message || "Generation failed."); }
    finally { setBusy(""); }
  }

  async function save(group, field) {
    const id = group.key + "." + field.key;
    let value;
    try {
      value = JSON.parse(drafts[id] ?? "null");
      if (field.kind === "string" && value !== null && typeof value !== "string") throw new Error("या field साठी JSON string आवश्यक आहे.");
      if (field.kind === "object" && (!value || typeof value !== "object" || Array.isArray(value))) throw new Error("या field साठी JSON object आवश्यक आहे.");
    } catch (err) { setError(err.message || "Invalid JSON."); return; }
    setSaving(id); setError(""); setNotice("");
    try {
      const existing = readField(record.details, group.key, field.key);
      const result = await apiRequest(base, { method: "PUT", body: {
        section: group.key, field: field.key, value,
        appendToArray: field.kind === "item",
        generationStatus: "UNVERIFIED",
        changeType: existing !== undefined ? "REGENERATED" : "GENERATED"
      } });
      if (!result?.success) throw new Error(result?.message || "Unable to save field.");
      setRecord(result.data);
      const saved = readField(result.data.details, group.key, field.key);
      setDrafts(current => { const next = { ...current }; if (field.kind === "item") delete next[id]; else next[id] = pretty(saved); return next; });
      setNotice(field.label + " database मध्ये save झाले. इतर fields बदललेले नाहीत.");
    } catch (err) { setError(err.message || "Unable to save field."); }
    finally { setSaving(""); }
  }

  return <AdminPageContainer>
    <div className="space-y-4">
      <button type="button" onClick={() => navigate(-1)} className="rounded-lg border border-border px-3 py-2 text-sm">← Back to Version List</button>
      <PageHeader title="Version Full Details" description="प्रत्येक माहिती स्वतंत्रपणे Generate, Review आणि Save करा. एका Generate request मध्ये एकच field तयार होतो." />
      {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}
      {!record ? <p className="text-sm text-muted-foreground">Loading Version details...</p> : <>
        <section className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs uppercase text-muted-foreground">{record.provider.name} · {record.version.version_type}</p>
          <h2 className="text-xl font-semibold">{record.version.display_name}</h2>
          <p className="text-sm text-muted-foreground">{record.version.version_key}</p>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <p>Availability: {record.version.availability_status}</p><p>Running: {record.version.running_status}</p>
            <p>Integration: {record.version.integration_status || "Not reported"}</p><p>Source verification: {record.version.source_verification_status}</p>
            <p>Last updated: {record.updatedAt || "Not saved"}</p><p>Overall status: {record.generationStatus}</p>
          </div>
        </section>
        <section className="rounded-xl border border-border bg-card p-4 space-y-2">
          <h2 className="font-semibold">Generation Instructions (Optional)</h2>
          <textarea className="w-full rounded-lg border border-border bg-background p-3 text-sm" rows={2} maxLength={300} value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="उदा. Node.js integration वर लक्ष केंद्रित करा." />
          <p className="text-xs text-muted-foreground">प्रत्येक Generate request मध्ये फक्त निवडलेल्या field ची माहिती जाते. Array प्रकारासाठी प्रत्येक क्लिकमध्ये एक item तयार होतो. Existing saved items आपोआप regenerate होत नाहीत. Output UNVERIFIED आहे; live API test होत नाही.</p>
        </section>
        {GROUPS.map(group => <section key={group.key} className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h2 className="font-semibold">{group.title}</h2>
          {group.fields.map(field => {
            const id = group.key + "." + field.key;
            const saved = readField(record.details, group.key, field.key);
            const currentDraft = drafts[id] ?? (field.kind === "item" ? "null" : pretty(saved));
            const hasSaved = saved !== undefined && saved !== null && saved !== "";
            return <article key={id} className="rounded-lg border border-border p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h3 className="text-sm font-semibold">{field.label}</h3>{field.help && <p className="text-xs text-muted-foreground">{field.help}</p>}</div>
                <span className="text-xs text-muted-foreground">{hasSaved ? (Array.isArray(saved) ? saved.length + " saved items" : "Saved") : "Not saved"}</span>
              </div>
              {hasSaved && <div className="rounded-lg bg-muted/30 p-3"><p className="mb-2 text-xs font-semibold text-muted-foreground">SAVED INFORMATION</p><ReadableValue value={saved} /></div>}
              <details className="rounded-lg border border-border/70 p-2">
                <summary className="cursor-pointer text-xs font-medium">Generated Draft / Manual Editor</summary>
                <textarea spellCheck={false} className="mt-2 min-h-24 w-full rounded-lg border border-border bg-background p-3 font-mono text-xs" value={currentDraft} onChange={event => setDrafts(current => ({ ...current, [id]: event.target.value }))} placeholder={field.kind === "string" ? 'JSON string, उदा. "https://api.example.com"' : field.kind === "item" ? 'एक item JSON स्वरूपात' : "{}"} />
                <p className="mt-1 text-xs text-muted-foreground">Item field साठी Generate Next Item करा; Save केल्यावर तो saved list मध्ये append होईल.</p>
              </details>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!record.canGenerateDetails || Boolean(busy) || Boolean(saving)} onClick={() => generate(group, field)} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy === id ? "Generating..." : field.kind === "item" ? "Generate Next Item" : hasSaved ? "Regenerate This Field" : "Generate This Field"}</button>
                <button type="button" disabled={!record.canEdit || Boolean(busy) || Boolean(saving) || drafts[id] === undefined} onClick={() => save(group, field)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{saving === id ? "Saving..." : field.kind === "item" ? "Save / Add Item" : "Save This Field"}</button>
                <button type="button" disabled={Boolean(busy) || Boolean(saving)} onClick={() => setDrafts(current => { const next = { ...current }; delete next[id]; return next; })} className="rounded-lg border border-border px-3 py-2 text-xs">Clear Draft</button>
              </div>
            </article>;
          })}
        </section>)}
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">Generation / Update History</h2>
          {record.history?.length ? <div className="mt-3 space-y-2">{record.history.map(item => <div key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/50 p-3 text-sm"><span>{item.change_type} · {item.generation_status}</span><span className="text-xs text-muted-foreground">{item.created_at}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No saved history yet.</p>}
        </section>
        <p className="text-xs text-muted-foreground">Security: येथे API keys किंवा secrets टाकू नका. माहिती save केल्याने Provider/model enable, activate किंवा deploy होत नाही.</p>
      </>}
    </div>
  </AdminPageContainer>;
}
