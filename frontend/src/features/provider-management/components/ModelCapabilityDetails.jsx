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
        </article>)}
        {!filteredUtilities.length && <p className="p-4 text-center text-sm text-muted-foreground">No matching utilities.</p>}
      </div>
    </div>}

    {activeTab === "files" && <FileSupport model={model} />}

    {activeTab === "uses" && <div className="space-y-3">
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
