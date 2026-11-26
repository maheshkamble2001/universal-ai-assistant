import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";
import { apiRequest } from "../../../lib/apiClient";

const SECTION_DEFS = [
  { key: "overview", title: "1. Overview", description: "Purpose, capabilities, use cases, strengths and limitations.", type: "text" },
  { key: "api", title: "2. API & Endpoints", description: "Base URL, API version, endpoints, authentication, headers and parameters." },
  { key: "bindings", title: "3. API Bindings & Schemas", description: "SDK packages, methods, parameter mappings, request/response schemas and examples." },
  { key: "documentation", title: "4. Documentation", description: "Official URLs, setup guide, examples, errors, rate limits and pricing." },
  { key: "setup", title: "5. Setup & Environment", description: "Install commands, environment variables, prerequisites and configuration." },
  { key: "compatibility", title: "6. Compatibility", description: "Languages, runtime requirements, platforms, dependencies and notes." },
  { key: "verification", title: "7. Verification & Unknowns", description: "Verification status, sources, unknowns, warnings and verification checklist." }
];
const pretty = value => typeof value === "string" ? value : JSON.stringify(value ?? {}, null, 2);
const LABELS = {
  baseUrl: "API चा मुख्य पत्ता", apiVersion: "API आवृत्ती", endpoints: "API मधील उपलब्ध मार्ग",
  authentication: "ओळख पडताळणी / Login पद्धत", headers: "Request सोबत पाठवायची माहिती",
  queryParameters: "URL मधील पर्यायी माहिती", requestParameters: "Request मधील आवश्यक माहिती",
  sdkPackages: "वापरण्यासाठी Software Packages", methods: "उपलब्ध Functions / Methods",
  parameterMappings: "कोणती माहिती कुठे द्यायची", requestSchema: "पाठवायच्या माहितीचा नमुना",
  responseSchema: "परत मिळणाऱ्या माहितीचा नमुना", examples: "उदाहरणे",
  officialUrls: "अधिकृत Documentation Links", setupGuide: "Setup करण्याच्या सूचना",
  errorCodes: "Error Codes आणि त्यांचे अर्थ", rateLimits: "वापर मर्यादा", pricing: "किंमत",
  installCommands: "Install करण्याच्या Commands", environmentVariables: "Environment Settings",
  configuration: "Configuration / सेटिंग्ज", prerequisites: "सुरुवातीला आवश्यक गोष्टी",
  stepByStep: "क्रमवार Setup", languages: "Supported Programming Languages",
  runtimeRequirements: "चालवण्यासाठी आवश्यक Software", supportedPlatforms: "Supported Platforms",
  dependencies: "आवश्यक Dependencies", notes: "महत्त्वाच्या नोंदी", status: "तपासणीची स्थिती",
  sources: "माहितीचे Sources", unknowns: "अजून निश्चित नसलेली माहिती",
  verificationChecklist: "तपासणीसाठी बाकी असलेल्या गोष्टी", warnings: "सूचना"
};
const EXPLANATIONS = {
  baseUrl: "या Version च्या API ला जोडण्यासाठी वापरला जाणारा मुख्य URL.",
  apiVersion: "API च्या कोणत्या आवृत्तीशी संवाद साधायचा ते सांगते.",
  authentication: "तुमची विनंती अधिकृत आहे हे Provider कसे तपासतो.",
  headers: "प्रत्येक API विनंतीसोबत पाठवली जाणारी अतिरिक्त माहिती.",
  queryParameters: "URL मध्ये पाठवलेले पर्यायी filters किंवा settings.",
  requestParameters: "API ला काम करण्यासाठी पाठवावी लागणारी माहिती.",
  requestSchema: "API कडे पाठवायच्या JSON माहितीचा आकार.",
  responseSchema: "API कडून उत्तरात मिळणाऱ्या JSON माहितीचा आकार.",
  rateLimits: "ठराविक वेळेत किती विनंत्या करता येतात याची मर्यादा.",
  environmentVariables: "App च्या बाहेर ठेवलेल्या configuration values; secret keys सुरक्षित ठेवा.",
  runtimeRequirements: "हा Provider वापरण्यासाठी आवश्यक runtime किंवा software आवृत्त्या.",
  status: "ही माहिती अधिकृत स्रोतांशी पडताळली आहे का याची स्थिती."
};
const humanLabel = key => LABELS[key] || key.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^./, c => c.toUpperCase());
function ReadableValue({ value, fieldKey = "" }) {
  if (value === null || value === undefined || value === "") return <span className="text-sm italic text-muted-foreground">माहिती उपलब्ध नाही</span>;
  if (typeof value === "boolean") return <span className="text-sm">{value ? "होय" : "नाही"}</span>;
  if (typeof value === "number") return <span className="text-sm">{value}</span>;
  if (typeof value === "string") {
    const isUrl = /^https:\/\//i.test(value);
    const isCode = /url|command|package|method|schema|parameter|header/i.test(fieldKey);
    return isUrl ? <a className="break-all text-sm text-primary underline" href={value} target="_blank" rel="noreferrer">{value}</a>
      : <span className={"whitespace-pre-wrap break-words text-sm " + (isCode ? "font-mono" : "")}>{value}</span>;
  }
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-sm italic text-muted-foreground">माहिती उपलब्ध नाही</span>;
    return <div className="space-y-2">{value.map((item, index) => <div key={index} className="rounded-lg border border-border/70 bg-background/60 p-3"><div className="mb-1 text-xs text-muted-foreground">नोंद {index + 1}</div><ReadableValue value={item} fieldKey={fieldKey} /></div>)}</div>;
  }
  return <div className="grid gap-3 sm:grid-cols-2">{Object.entries(value).map(([key, child]) => <div key={key} className="min-w-0 rounded-lg bg-muted/40 p-3"><div className="mb-1 text-sm font-medium">{humanLabel(key)}</div>{EXPLANATIONS[key] && <p className="mb-2 text-xs text-muted-foreground">{EXPLANATIONS[key]}</p>}<ReadableValue value={child} fieldKey={key} /></div>)}</div>;
}
const parseSection = (key, value) => {
  if (key === "overview") return value;
  const parsed = JSON.parse(value || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("This section must be a valid JSON object.");
  return parsed;
};

export default function ProviderVersionDetailsPage() {
  const { providerId, versionId } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [instructions, setInstructions] = useState("");
  const [showEditors, setShowEditors] = useState({});
  const [busySection, setBusySection] = useState("");
  const [savingSection, setSavingSection] = useState("");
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
      for (const section of SECTION_DEFS) next[section.key] = pretty(result.data.details?.[section.key] ?? (section.type === "text" ? "" : {}));
      setDrafts(next);
    } catch (err) { setError(err.message || "Unable to load Version details."); }
  }, [base]);

  useEffect(() => { load(); }, [load]);

  async function generate(sectionKey) {
    setBusySection(sectionKey); setNotice(""); setError("");
    try {
      const result = await apiRequest(base + "/" + sectionKey + "/generate-preview", { method: "POST", body: { instructions } });
      if (!result?.success) throw new Error(result?.message || "Generation failed.");
      setDrafts(current => ({ ...current, [sectionKey]: pretty(result.data.value) }));
      setNotice(sectionKey.toUpperCase() + " draft generated. Review it and save this section separately; other sections will not change.");
    } catch (err) { setError(err.message || "Generation failed."); }
    finally { setBusySection(""); }
  }

  async function save(sectionKey) {
    let value;
    try { value = parseSection(sectionKey, drafts[sectionKey]); }
    catch (err) { setError(err.message || "Invalid section data."); return; }
    setSavingSection(sectionKey); setError(""); setNotice("");
    try {
      const result = await apiRequest(base, { method: "PUT", body: { section: sectionKey, value, generationStatus: "UNVERIFIED", changeType: record?.details?.[sectionKey] !== undefined ? "REGENERATED" : "GENERATED" } });
      if (!result?.success) throw new Error(result?.message || "Unable to save section.");
      setRecord(result.data);
      setDrafts(current => ({ ...current, [sectionKey]: pretty(result.data.details?.[sectionKey] ?? value) }));
      setNotice(sectionKey.toUpperCase() + " saved successfully. Other sections were preserved.");
    } catch (err) { setError(err.message || "Unable to save section."); }
    finally { setSavingSection(""); }
  }

  return <AdminPageContainer>
    <div className="space-y-4">
      <button type="button" onClick={() => navigate(-1)} className="rounded-lg border border-border px-3 py-2 text-sm">← Back to Version List</button>
      <PageHeader title="Version Full Details" description="Generate, regenerate, edit and save each technical documentation section independently." />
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
          <textarea className="w-full rounded-lg border border-border bg-background p-3 text-sm" rows={2} maxLength={500} value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="Example: Focus on Node.js integration and practical request/response examples." />
          <p className="text-xs text-muted-foreground">Each Generate/Regenerate button works only on its own section. Generation creates a draft; Save stores only that section. Knowledge-based output is not live web verification or API testing.</p>
        </section>
        {SECTION_DEFS.map(section => {
          const hasSaved = record.details?.[section.key] !== undefined;
          return <section key={section.key} className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{section.title}</h2><span className="text-xs text-muted-foreground">{hasSaved ? "Saved" : "Not generated"}</span></div><p className="text-xs text-muted-foreground">{section.description}</p></div>
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">सोप्या भाषेत माहिती</p>
              {(() => {
                let readable = drafts[section.key] ?? "";
                if (section.type !== "text") {
                  try { readable = JSON.parse(readable || "{}"); }
                  catch { return <p className="text-sm text-amber-700">JSON format योग्य नाही. खालील Advanced Editor मधून दुरुस्त करा.</p>; }
                }
                return readable && (typeof readable !== "object" || Object.keys(readable).length || Array.isArray(readable))
                  ? <ReadableValue value={readable} fieldKey={section.key} />
                  : <p className="text-sm text-muted-foreground">अजून माहिती तयार केलेली नाही. Generate बटण वापरा.</p>;
              })()}
            </div>
            <details className="rounded-lg border border-border p-3">
              <summary className="cursor-pointer text-sm font-medium">Advanced Editor (तांत्रिक JSON बदलण्यासाठी)</summary>
              <p className="my-2 text-xs text-muted-foreground">हीच माहिती तांत्रिक JSON स्वरूपात आहे. बदल केल्यावर Save Section दाबा.</p>
              <textarea aria-label={section.title + " advanced editor"} spellCheck={false} className={"w-full rounded-lg border border-border bg-background p-3 font-mono text-xs " + (section.type === "text" ? "min-h-32" : "min-h-56")} value={drafts[section.key] ?? ""} onChange={event => setDrafts(current => ({ ...current, [section.key]: event.target.value }))} placeholder={section.type === "text" ? "Overview text..." : "Enter a valid JSON object or generate this section..."} />
            </details>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!record.canGenerateDetails || Boolean(busySection) || Boolean(savingSection)} onClick={() => generate(section.key)} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busySection === section.key ? "Generating..." : hasSaved ? "Regenerate " + section.title.split(". ")[1] : "Generate " + section.title.split(". ")[1]}</button>
              <button type="button" disabled={!record.canEdit || Boolean(busySection) || Boolean(savingSection)} onClick={() => save(section.key)} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50">{savingSection === section.key ? "Saving..." : "Save Section"}</button>
              <button type="button" disabled={Boolean(busySection) || Boolean(savingSection)} onClick={() => setDrafts(current => ({ ...current, [section.key]: pretty(record.details?.[section.key] ?? (section.type === "text" ? "" : {})) }))} className="rounded-lg border border-border px-3 py-2 text-sm">Discard Draft</button>
            </div>
          </section>;
        })}
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">Generation / Update History</h2>
          {record.history?.length ? <div className="mt-3 space-y-2">{record.history.map(item => <div key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted/50 p-3 text-sm"><span>{item.change_type} · {item.generation_status}</span><span className="text-xs text-muted-foreground">{item.created_at}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No saved history yet.</p>}
        </section>
        <p className="text-xs text-muted-foreground">Security: API keys and secrets must never be entered here. Saving documentation does not enable, activate, or deploy a Provider or model.</p>
      </>}
    </div>
  </AdminPageContainer>;
}
