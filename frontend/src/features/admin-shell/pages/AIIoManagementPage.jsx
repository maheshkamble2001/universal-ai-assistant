import { useMemo, useState } from "react";
import AdminPageContainer from "../../../components/common/AdminPageContainer";
import PageHeader from "../../../components/common/PageHeader";

const INPUT_GROUPS = [
  ["Text & Language", ["Plain text","Rich text","Markdown","HTML","XML","Natural-language prompt","Chat conversation","System instructions","Multilingual text"]],
  ["Images", ["JPEG / JPG","PNG","GIF","WEBP","BMP","TIFF","SVG","Image URL","Multiple images","Image sequence"]],
  ["Audio", ["MP3","WAV","AAC","M4A","FLAC","OGG","OPUS","Audio URL","Live audio stream","Speech input"]],
  ["Video", ["MP4","MOV","AVI","MKV","WEBM","Video URL","Live video stream","Video frames"]],
  ["Documents", ["PDF","DOC","DOCX","TXT","RTF","ODT","EPUB"]],
  ["Spreadsheets & Data", ["CSV","XLS","XLSX","ODS","JSON","JSONL","YAML","TOML","SQL data"]],
  ["Presentations", ["PPT","PPTX","ODP","Presentation slides"]],
  ["Code & Development", ["JavaScript","TypeScript","Python","Java","C / C++","C#","PHP","Go","Rust","HTML / CSS","SQL","Source repository","Code archive"]],
  ["Web & External Data", ["HTTP / HTTPS URL","Website content","API response","Webhook payload","RSS / Atom","Database records","Cloud storage reference"]],
  ["Archives", ["ZIP","TAR","GZ","7Z","RAR"]],
  ["Structured & Specialized", ["Coordinates / GPS","Geospatial data","Sensor data","Time series","Tabular data","Graph data","Knowledge graph","Binary data","Robotics / motion data"]],
].map(([category, names]) => ({ category, names }));

const OUTPUT_GROUPS = [
  ["Text & Language", ["Plain text","Rich text","Markdown","HTML","XML","Multilingual response","Chat response","Summary","Translation"]],
  ["Structured Data", ["JSON","JSON Schema","JSONL","CSV","YAML","XML","SQL","Tabular data"]],
  ["Images", ["PNG","JPEG","WEBP","SVG","Image generation","Image editing","Image variation"]],
  ["Audio", ["MP3","WAV","Speech","Text-to-speech","Audio generation","Audio translation"]],
  ["Video", ["MP4","WEBM","Video generation","Video editing","Video summary"]],
  ["Documents", ["PDF","DOCX","TXT","RTF","Markdown","EPUB"]],
  ["Spreadsheets", ["XLSX","CSV","ODS"]],
  ["Presentations", ["PPTX","ODP","PDF slides"]],
  ["Development", ["Source code","Scripts","Configuration files","API definitions","SQL scripts","Project structures","Software packages"]],
  ["Visual & Analytical", ["Charts","Graphs","Diagrams","Flowcharts","Reports","Dashboards","Data visualizations"]],
  ["Actions & Execution", ["API call result","Tool execution result","Database operation result","File operation result","Workflow result","Automation result"]],
].map(([category, names]) => ({ category, names }));

const PROCESSING = [
  ["Read & understand", "Read, parse, understand, inspect, extract, analyze"],
  ["Prepare & validate", "Validate, normalize, classify, detect format, sanitize"],
  ["Transform", "Convert, compress, decompress, translate, transcribe, transform"],
  ["Create & modify", "Generate, edit, merge, split, redact, enrich"],
  ["Deliver", "Preview, render, export, package, verify integrity"],
];

const COMPATIBILITY = [
  { provider: "Anthropic", model: "Claude Haiku 5.5", input: "Text, JPEG, PNG, GIF, WEBP, PDF; structured data as text; tool definitions", output: "Text, tool-use requests, structured JSON", status: "Documented in project capability notes", caveat: "No native audio/video or Office document input; no native generated media files." },
  { provider: "Google Gemini", model: "9 probe-passed models", input: "Model-specific; generation, robotics, TTS and embedding tasks are catalogued", output: "Model-specific text, speech or embedding response", status: "Minimal API probe passed; task catalogue is model-specific", caveat: "A minimal probe does not verify every modality or task. Live metadata-only models are excluded." },
  { provider: "Groq", model: "GPT OSS 120B / 20B", input: "Text conversation and prompt", output: "Text response", status: "Configured model setup + utility tests passed", caveat: "Do not infer image/audio support for these text models." },
  { provider: "Groq", model: "GPT OSS Safeguard 20B", input: "Text for moderation", output: "Moderation response", status: "Configured model setup + utility tests passed", caveat: "Provider response is not a certification or guarantee." },
  { provider: "Groq", model: "Llama Prompt Guard 2 22M / 86M", input: "Untrusted text / prompt", output: "Prompt-security moderation result", status: "Configured model setup + utility tests passed", caveat: "Use as a screening signal, not the only security control." },
  { provider: "Groq", model: "Whisper Large V3", input: "Caller-supplied audio file", output: "Transcription or translated text", status: "Configured model setup + utility tests passed", caveat: "Audio bytes are supplied by the caller; utility does not fetch or store files." },
  { provider: "Groq", model: "Whisper Large V3 Turbo", input: "Caller-supplied audio file", output: "Transcription text", status: "Configured model setup + utility tests passed", caveat: "Audio bytes are supplied by the caller; utility does not fetch or store files." },
];

const UTILITIES = [
  { provider: "Anthropic", file: "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js", tests: "claudeHaikuTaskUtilities.test.js", detail: "66 task utility descriptors across Micro, Small, Medium, Large and Complex levels." },
  { provider: "Google Gemini", file: "backend-new/src/shared/utilities/googleGeminiTaskUtilities.js", tests: "googleGeminiTaskUtilities.test.js", detail: "Model-specific generation, robotics, text-to-speech and embedding utilities for nine probe-passed models." },
  { provider: "Groq", file: "backend-new/src/shared/utilities/groqTaskUtilities.js", tests: "groqTaskUtilities.test.js", detail: "19 model-specific task utilities across seven configured models." },
  { provider: "Universal", file: "backend-new/src/modules/ai/services/universalInputIntake.js", tests: "universalInputIntake.test.js", detail: "Provider-neutral metadata intake for text, structured data, file references and validated URLs; not a file parser." },
];

const WORKFLOWS = [
  ["Input Intake", "Receive text, file references, URLs and structured data; validate metadata and limits."],
  ["Input Normalization", "Detect type, encoding and modality; map accepted input into a canonical context package."],
  ["Capability Negotiation", "Compare task requirements with verified provider/model capabilities and constraints."],
  ["Provider Request Adaptation", "Map the canonical request into the selected provider's request format."],
  ["Output Normalization", "Classify provider responses and map text, structured data, tool calls and artifacts."],
  ["Output Delivery", "Validate, preview and deliver the supported result with limitations clearly stated."],
];

const TABS = [
  ["overview","Overview"],["input","Input Types"],["output","Output Types"],["processing","Processing"],
  ["compatibility","Compatibility"],["utilities","Utilities & Files"],["workflows","Workflows"],
];

function Stat({ label, value }) {
  return <div className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p></div>;
}

function TypeGroups({ groups, query }) {
  const filtered = groups.map((group) => ({ ...group, names: group.names.filter((name) => (group.category + " " + name).toLowerCase().includes(query.toLowerCase())) })).filter((group) => group.names.length);
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map((group) => <section key={group.category} className="rounded-xl border border-border bg-card p-4"><h3 className="font-semibold">{group.category}</h3><div className="mt-3 flex flex-wrap gap-2">{group.names.map((name) => <span key={name} className="rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs">{name}</span>)}</div></section>)}{!filtered.length && <p className="text-sm text-muted-foreground">No matching types.</p>}</div>;
}

export default function AIIoManagementPage() {
  const [tab, setTab] = useState("overview");
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState("All");
  const inputCount = INPUT_GROUPS.reduce((sum, group) => sum + group.names.length, 0);
  const outputCount = OUTPUT_GROUPS.reduce((sum, group) => sum + group.names.length, 0);
  const filteredCompatibility = useMemo(() => COMPATIBILITY.filter((item) => (providerFilter === "All" || item.provider === providerFilter) && (Object.values(item).join(" ").toLowerCase().includes(query.toLowerCase()))), [providerFilter, query]);
  const filteredUtilities = UTILITIES.filter((item) => Object.values(item).join(" ").toLowerCase().includes(query.toLowerCase()));

  return <AdminPageContainer>
    <PageHeader title="AI Input & Output Management" description="Hard-coded master catalogue of input types, output types, processing operations, verified model compatibility, utilities and end-to-end workflows." />
    <div className="flex flex-wrap gap-2">{TABS.map(([id,label]) => <button key={id} type="button" onClick={() => { setTab(id); setQuery(""); }} className={`rounded-xl px-3 py-2 text-sm font-medium transition ${tab === id ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"}`}>{label}</button>)}</div>
    {(tab === "input" || tab === "output" || tab === "compatibility" || tab === "utilities") && <div className="flex flex-col gap-2 sm:flex-row"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search types, models, utilities or files…" className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm sm:max-w-md" />{tab === "compatibility" && <select value={providerFilter} onChange={(event) => setProviderFilter(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm"><option>All</option><option>Anthropic</option><option>Google Gemini</option><option>Groq</option></select>}</div>}
    {tab === "overview" && <div className="space-y-5"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Input types" value={inputCount} /><Stat label="Output types" value={outputCount} /><Stat label="Processing groups" value={PROCESSING.length} /><Stat label="Compatibility entries" value={COMPATIBILITY.length} /></div><div className="grid gap-3 lg:grid-cols-2"><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Management scope</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">This page is a static reference catalogue. It does not configure providers, execute utilities, parse files, generate media, or claim support merely because a format is listed.</p><p className="mt-3 text-xs text-muted-foreground">All records in this page are hard-coded in the frontend source.</p></section><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Capability status definitions</h2><div className="mt-3 space-y-2 text-sm"><p><b>Native supported:</b> provider/model accepts or emits the format directly.</p><p><b>Utility supported:</b> an implemented utility or adapter handles the operation.</p><p><b>Conversion required:</b> a separate converter/processor is required.</p><p><b>Partial / unverified:</b> support is limited or has not been proven by tests.</p><p><b>Not supported:</b> known unsupported by the selected model/setup.</p></div></section></div></div>}
    {tab === "input" && <TypeGroups groups={INPUT_GROUPS} query={query} />}
    {tab === "output" && <TypeGroups groups={OUTPUT_GROUPS} query={query} />}
    {tab === "processing" && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{PROCESSING.map(([name,operations]) => <section key={name} className="rounded-xl border border-border bg-card p-4"><h3 className="font-semibold">{name}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{operations}</p></section>)}</div>}
    {tab === "compatibility" && <div className="space-y-3">{filteredCompatibility.map((item) => <section key={item.provider + item.model} className="rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">{item.provider}</p><h3 className="mt-1 font-semibold">{item.model}</h3></div><span className="rounded-full border border-border px-2.5 py-1 text-xs">{item.status}</span></div><div className="mt-3 grid gap-3 md:grid-cols-2"><div><p className="text-xs font-semibold text-muted-foreground">INPUT</p><p className="mt-1 text-sm">{item.input}</p></div><div><p className="text-xs font-semibold text-muted-foreground">OUTPUT</p><p className="mt-1 text-sm">{item.output}</p></div></div><p className="mt-3 text-xs leading-5 text-muted-foreground">Limitations: {item.caveat}</p></section>)}{!filteredCompatibility.length && <p className="text-sm text-muted-foreground">No matching compatibility entries.</p>}</div>}
    {tab === "utilities" && <div className="grid gap-3 lg:grid-cols-2">{filteredUtilities.map((item) => <section key={item.provider} className="rounded-xl border border-border bg-card p-4"><p className="text-xs font-semibold uppercase tracking-wider text-primary">{item.provider}</p><p className="mt-1 text-sm">{item.detail}</p><div className="mt-3 space-y-1 text-xs text-muted-foreground"><p className="break-all"><b>Utility:</b> {item.file}</p><p><b>Test:</b> {item.tests}</p></div></section>)}</div>}
    {tab === "workflows" && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{WORKFLOWS.map(([name,description],index) => <section key={name} className="rounded-xl border border-border bg-card p-4"><p className="text-xs font-semibold text-primary">STEP {String(index + 1).padStart(2,"0")}</p><h3 className="mt-1 font-semibold">{name}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></section>)}</div>}
  </AdminPageContainer>;
}
