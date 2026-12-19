import { useMemo, useState } from "react";

const tabs = [
  { id: "tasks", label: "Tasks" },
  { id: "utilities", label: "Utilities" },
  { id: "files", label: "Files" },
  { id: "uses", label: "Uses" },
];

const levels = ["micro", "small", "medium", "large", "complex"];

function label(value) {
  return String(value || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const CLAUDE_HAIKU_UTILITY_FILES = Object.freeze({
  utility: "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  setup: [
    "backend-new/src/modules/ai/providers/anthropic/utility.js",
    "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
    "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
  ],
  tests: [
    "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
    "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
  ],
});

function UtilityFileMapping({ model }) {
  const isClaudeHaiku = model?.providerId === "anthropic" && model?.key === "claude-haiku-5-5";
  if (!isClaudeHaiku) return null;

  return <details className="mt-3 rounded-lg border border-border bg-muted/30 p-2.5">
    <summary className="cursor-pointer text-xs font-semibold text-foreground">Source, setup & test files</summary>
    <div className="mt-3 space-y-2 text-xs">
      <div>
        <p className="font-semibold text-foreground">Utility definition file</p>
        <code className="mt-1 block break-all text-muted-foreground">{CLAUDE_HAIKU_UTILITY_FILES.utility}</code>
        <p className="mt-1 text-muted-foreground">All currently registered Claude Haiku task utility definitions are maintained in this shared file.</p>
      </div>
      <div>
        <p className="font-semibold text-foreground">Setup & registration files</p>
        {CLAUDE_HAIKU_UTILITY_FILES.setup.map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}
      </div>
      <div>
        <p className="font-semibold text-foreground">Test files</p>
        {CLAUDE_HAIKU_UTILITY_FILES.tests.map((file) => <code key={file} className="mt-1 block break-all text-muted-foreground">{file}</code>)}
      </div>
    </div>
  </details>;
}


function ResourceFileMapping({ title, description, files, note }) {
  return <details className="mt-3 rounded-lg border border-border bg-muted/30 p-2.5">
    <summary className="cursor-pointer text-xs font-semibold text-foreground">{title}</summary>
    <div className="mt-2 space-y-2 text-xs">
      {description && <p className="text-muted-foreground">{description}</p>}
      {files.map((file) => <code key={file} className="block break-all text-muted-foreground">{file}</code>)}
      {note && <p className="text-muted-foreground">{note}</p>}
    </div>
  </details>;
}

const TASK_FILES = [
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
  "backend-new/src/modules/ai/providers/anthropic/utility.js",
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
  "backend-new/src/modules/ai/providers/anthropic/tests/providerSetup.test.js",
];

const FILE_CAPABILITY_FILES = [
  "backend-new/src/modules/ai/providers/anthropic/claudeHaikuCapabilities.js",
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  "backend-new/src/modules/ai/providers/anthropic/utility.js",
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.test.js",
];

const USAGE_FLOW_FILES = [
  "backend-new/src/shared/utilities/claudeHaikuTaskUtilities.js",
  "backend-new/src/modules/ai/providers/anthropic/catalog/model-catalog.js",
  "backend-new/src/modules/ai/providers/anthropic/utility.js",
  "backend-new/src/modules/ai/providers/shared/providerUtilities.js",
  "backend-new/src/modules/ai/application/createAIProviderRegistry.js",
];

function FileSupport({ model }) {
  const isClaudeHaiku = model?.providerId === "anthropic" && model?.key === "claude-haiku-5-5";
  if (isClaudeHaiku) {
    return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {[
        ["Text", "Direct text input"],
        ["PDF", "Direct PDF document input"],
        ["Images", "JPEG, PNG, GIF and WEBP"],
        ["Audio", "Not supported as direct model input"],
        ["Video", "Not supported as direct model input"],
        ["Office files", "DOC, DOCX, XLS, XLSX and PPT are not direct inputs"],
      ].map(([name, description]) => <div key={name} className="rounded-lg border border-border bg-background p-3">
        <p className="text-sm font-medium">{name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>)}
    </div>;
  }

  const modalities = Array.isArray(model?.modality) ? model.modality : [];
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">{modalities.length ? modalities.map((item) => <span key={item} className="rounded-full border border-border px-3 py-1 text-xs">{label(item)}</span>) : <span className="text-sm text-muted-foreground">No modality metadata is registered for this model.</span>}</div>
    <p className="text-xs text-muted-foreground">The provider catalogue exposes modalities, not verified file extensions. File-level compatibility is not inferred from a modality label.</p>
  </div>;
}

export default function ModelCapabilityDetails({ model }) {
  const [activeTab, setActiveTab] = useState("tasks");
  const [search, setSearch] = useState("");
  const utilities = Array.isArray(model?.taskUtilities) ? model.taskUtilities : [];
  const filteredUtilities = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return utilities;
    return utilities.filter((item) => [item.id, item.name, item.category, item.taskLevel, item.instruction]
      .some((value) => String(value || "").toLowerCase().includes(query)));
  }, [utilities, search]);

  const levelCounts = levels.map((level) => ({
    level,
    count: utilities.filter((item) => item.taskLevel === level).length,
  })).filter((item) => item.count > 0);

  return <div className="space-y-4 rounded-xl border border-primary/20 bg-muted/20 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h4 className="font-semibold text-foreground">Model capabilities & task utilities</h4>
        <p className="mt-1 text-xs text-muted-foreground">{model.name || model.key} · {utilities.length} assigned utility(ies) · model-specific catalogue data</p>
      </div>
      <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground">{model.providerId} / {model.key}</span>
    </div>
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Model capability details">
      {tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id}
        onClick={() => setActiveTab(tab.id)}
        className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${activeTab === tab.id ? "bg-primary text-primary-foreground" : "border border-border bg-background text-muted-foreground hover:bg-muted"}`}>
        {tab.label}{tab.id === "utilities" || tab.id === "uses" ? ` (${utilities.length})` : ""}
      </button>)}
    </div>

    {activeTab === "tasks" && <div className="space-y-3">
      <ResourceFileMapping title="Task source, registration, setup & test files" description="Task types and instructions are defined in the shared utility catalogue, attached to Claude Haiku, and exposed through the provider registry." files={TASK_FILES} note="The current implementation uses a shared task utility file; there is not a separate source file for every individual task." />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {levelCounts.map(({ level, count }) => <div key={level} className="rounded-lg border border-border bg-background p-3">
          <p className="text-xs text-muted-foreground">{label(level)}</p><p className="mt-1 text-xl font-semibold tabular-nums">{count}</p>
        </div>)}
        {!utilities.length && <p className="col-span-full rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No task utilities are assigned to this model.</p>}
      </div>
      {utilities.length > 0 && <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Available task types</p>
        <div className="flex flex-wrap gap-2">{utilities.map((item) => <span key={item.id} className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs">{label(item.name || item.id)}</span>)}</div>
      </div>}
    </div>}

    {activeTab === "utilities" && <div className="space-y-3">
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search utilities by name, level or category…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
      <div className="max-h-[28rem] space-y-2 overflow-y-auto">
        {filteredUtilities.map((item) => <article key={item.id} className="rounded-lg border border-border bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm font-medium">{item.name || label(item.id)}</p><p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{item.id}</p></div>
            <div className="flex gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{label(item.taskLevel)}</span><span className="rounded-full border border-border px-2 py-1 text-[11px]">{label(item.category)}</span></div>
          </div>
          <UtilityFileMapping model={model} />
        </article>)}
        {!filteredUtilities.length && <p className="p-4 text-center text-sm text-muted-foreground">No matching utilities.</p>}
      </div>
    </div>}

    {activeTab === "files" && <div className="space-y-3">\n      <FileSupport model={model} />\n      <ResourceFileMapping title="File capability, processing setup & test files" description="These files define accepted input formats, validate supported image/PDF content blocks, and connect requests to the Anthropic API." files={FILE_CAPABILITY_FILES} note="Audio, video and Office documents are not presented as direct Claude Haiku inputs; no unsupported file conversion is implied." />\n    </div>}

    {activeTab === "uses" && <div className="space-y-3">\n      <ResourceFileMapping title="Utility usage & execution flow files" description="The request builder creates a model-ready task request; the model catalogue attaches utilities to Haiku; the provider registry exposes model setup; the Anthropic adapter sends the request." files={USAGE_FLOW_FILES} note="This documents the current utility-to-provider path; it does not claim every utility is integrated into every Aether task workflow." />
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search utility instructions…" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
      <div className="max-h-[28rem] space-y-2 overflow-y-auto">
        {filteredUtilities.map((item) => <article key={item.id} className="rounded-lg border border-border bg-background p-3">
          <p className="text-sm font-semibold">{item.name || label(item.id)}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.instruction || "No usage instructions are registered for this utility."}</p>
        </article>)}
        {!filteredUtilities.length && <p className="p-4 text-center text-sm text-muted-foreground">No matching usage instructions.</p>}
      </div>
    </div>}
  </div>;
}
