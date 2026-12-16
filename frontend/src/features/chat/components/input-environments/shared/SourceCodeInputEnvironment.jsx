import React, { useEffect, useMemo, useState } from "react";

const LANGUAGE_BY_EXTENSION = {
  js: "JavaScript", jsx: "React JSX", mjs: "JavaScript module", cjs: "CommonJS",
  ts: "TypeScript", tsx: "React TSX", py: "Python", java: "Java", c: "C",
  h: "C header", cpp: "C++", hpp: "C++ header", cs: "C#", go: "Go",
  rs: "Rust", php: "PHP", rb: "Ruby", css: "CSS", scss: "SCSS",
  vue: "Vue", svelte: "Svelte", sh: "Shell", bash: "Bash", ps1: "PowerShell",
  bat: "Batch", prisma: "Prisma", graphql: "GraphQL", sql: "SQL",
  yaml: "YAML", yml: "YAML", toml: "TOML", ini: "INI", md: "Markdown",
  mdx: "MDX", txt: "Plain text", gitignore: "Git ignore", dockerignore: "Docker ignore",
  editorconfig: "EditorConfig", npmrc: "npm config", nvmrc: "Node version",
  properties: "Properties", gradle: "Gradle", kt: "Kotlin", swift: "Swift",
  dart: "Dart", ipynb: "Jupyter Notebook", json: "JSON", xml: "XML",
};

function getLanguage(fileName) {
  const name = String(fileName || "");
  const base = name.split(/[\\/]/).pop() || name;
  if (/^(Dockerfile|Makefile|Procfile|Gemfile|Rakefile|LICENSE)$/i.test(base)) return base;
  const extension = base.includes(".") ? base.split(".").pop().toLowerCase() : "";
  return LANGUAGE_BY_EXTENSION[extension] || "Source";
}

function makeDataUrl(source) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare edited source file."));
    reader.onerror = () => reject(new Error("Unable to prepare edited source file."));
    reader.readAsDataURL(new Blob([source], { type: "text/plain;charset=utf-8" }));
  });
}

export default function SourceCodeInputEnvironment({ item, source, onReplace }) {
  const [draft, setDraft] = useState(source || "");
  const [mode, setMode] = useState("preview");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const language = useMemo(() => getLanguage(item?.fileName), [item?.fileName]);
  const lineCount = useMemo(() => draft ? draft.split(/\r\n|\r|\n/).length : 0, [draft]);

  useEffect(() => {
    setDraft(source || "");
    setMode("preview");
    setError("");
  }, [item, source]);

  async function saveChanges() {
    if (!onReplace || draft === source) return;
    setSaving(true);
    setError("");
    try {
      const blob = new Blob([draft], { type: "text/plain;charset=utf-8" });
      const dataUrl = await makeDataUrl(draft);
      onReplace({ ...item, dataUrl, textContent: draft, sizeBytes: blob.size, edited: true });
      setMode("preview");
    } catch (saveError) {
      setError(saveError?.message || "Unable to save source changes.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="overflow-hidden rounded-xl border border-gray-700">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 bg-gray-900 p-2">
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-primary/15 px-2 py-1 text-[11px] font-semibold text-primary">{language}</span>
        <span className="text-[11px] text-gray-400">{lineCount} lines · {new Blob([draft]).size.toLocaleString()} bytes</span>
      </div>
      <div className="flex gap-1">
        <button type="button" onClick={() => setMode("preview")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "preview" ? "bg-primary text-white" : "text-gray-300 hover:bg-gray-800")}>Source preview</button>
        <button type="button" onClick={() => setMode("editor")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "editor" ? "bg-primary text-white" : "text-gray-300 hover:bg-gray-800")}>Edit source</button>
      </div>
    </header>
    {mode === "editor" ? <div className="p-3">
      <textarea value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} aria-label={language + " source editor"} className="min-h-[60vh] w-full resize-y rounded-lg border border-gray-700 bg-gray-950 p-3 font-mono text-xs leading-5 text-gray-200 outline-none focus:border-primary" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-500">Source is displayed as text only; code is not executed in the preview.</p>
        <button type="button" onClick={() => void saveChanges()} disabled={!onReplace || saving || draft === source} className="rounded-lg bg-primary text-primary-foreground px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{saving ? "Saving…" : "Save changes to input"}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </div> : <pre className="max-h-[72vh] overflow-auto whitespace-pre-wrap break-words bg-gray-950 p-4 font-mono text-xs leading-5 text-gray-200">{draft}</pre>}
  </section>;
}
