import { useMemo, useRef, useState } from "react";

const FORMATS = {
  "LOG": { extensions: [".log"], label: "LOG", mimeType: "text/plain", description: "Application and system log files" },
  "YAML / YML": { extensions: [".yaml", ".yml"], label: "YAML", mimeType: "text/plain", description: "YAML configuration and data files" },
  "SQL": { extensions: [".sql"], label: "SQL", mimeType: "text/plain", description: "SQL scripts and queries" },
  "LaTeX (TEX)": { extensions: [".tex"], label: "LaTeX", mimeType: "text/plain", description: "LaTeX source documents" },
};

const MAX_BYTES = 10 * 1024 * 1024;
const countWords = (text) => text.trim() ? text.trim().split(/\s+/).length : 0;
const countLines = (text) => text ? text.split(/\r\n|\r|\n/).length : 0;

function toDataUrl(text) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare document content."));
    reader.onerror = () => reject(new Error("Unable to prepare document content."));
    reader.readAsDataURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  });
}

export default function PlainTextDocumentInputEnvironment({ format, value, onChange, disabled = false, onError }) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const revisionRef = useRef(0);
  const config = FORMATS[format];
  const source = String(value?.textContent || "");
  const extensionList = config?.extensions.join(", ") || "";
  const accept = config?.extensions.join(",");
  const stats = useMemo(() => ({ words: countWords(source), lines: countLines(source), characters: source.length }), [source]);

  if (!config) return null;

  async function loadFile(file) {
    if (!file) return;
    const lowerName = String(file.name || "").toLowerCase();
    if (!config.extensions.some((extension) => lowerName.endsWith(extension))) {
      onError?.(config.label + " Environment accepts " + extensionList + " files only.");
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.("A " + config.label + " file must be 10 MB or smaller.");
      return;
    }
    try {
      const textContent = await file.text();
      if (textContent.includes("\u0000")) throw new Error("The selected file is not a readable plain-text document.");
      const dataUrl = await toDataUrl(textContent);
      onChange({
        dataUrl, fileName: file.name, mimeType: config.mimeType, sizeBytes: new Blob([textContent]).size,
        textContent, wordCount: countWords(textContent), characterCount: textContent.length, lineCount: countLines(textContent),
      });
      onError?.("");
    } catch (error) {
      onError?.(error?.message || "Unable to read this document.");
    }
  }

  async function updateSource(nextSource, { recordHistory = true } = {}) {
    if (new Blob([nextSource]).size > MAX_BYTES) {
      onError?.("Edited content must remain within the 10 MB limit.");
      return;
    }
    if (recordHistory && nextSource !== source) {
      setHistory((previous) => [...previous.slice(-99), source]);
      setFuture([]);
    }
    const revision = ++revisionRef.current;
    try {
      const dataUrl = await toDataUrl(nextSource);
      if (revision !== revisionRef.current) return;
      onChange({
        ...(value || {}), dataUrl, fileName: value?.fileName || ("document" + config.extensions[0]),
        mimeType: config.mimeType, sizeBytes: new Blob([nextSource]).size, textContent: nextSource,
        wordCount: countWords(nextSource), characterCount: nextSource.length, lineCount: countLines(nextSource),
      });
      onError?.("");
    } catch (error) {
      if (revision === revisionRef.current) onError?.(error?.message || "Unable to update document content.");
    }
  }

  function undoEdit() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((items) => items.slice(0, -1));
    setFuture((items) => [...items, source]);
    void updateSource(previous, { recordHistory: false });
  }

  function redoEdit() {
    if (!future.length) return;
    const next = future[future.length - 1];
    setFuture((items) => items.slice(0, -1));
    setHistory((items) => [...items.slice(-99), source]);
    void updateSource(next, { recordHistory: false });
  }

  function replaceMatches() {
    if (!findText) return;
    void updateSource(source.split(findText).join(replaceText));
  }

  function normalizeDocument() {
    const normalized = source.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/[\t ]+$/g, "")).join("\n");
    void updateSource(normalized);
  }

  async function copyContent() {
    try { await navigator.clipboard.writeText(source); onError?.(config.label + " content copied."); }
    catch { onError?.("Clipboard access was blocked by the browser."); }
  }

  function downloadContent() {
    if (!value) return;
    const url = URL.createObjectURL(new Blob([source], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = value.fileName || ("document" + config.extensions[0]);
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="mt-2 rounded-xl border border-border bg-card p-3" aria-label={config.label + " input environment"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-primary">{config.label} Input Environment</h3>
          <p className="text-[11px] text-muted-foreground">{config.description} · editable source preview · maximum 10 MB</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="rounded-lg border border-primary/40 px-3 py-1.5 text-xs text-primary disabled:opacity-50">{value ? "Replace file" : "Choose file"}</button>
          {value && <>
            <button type="button" disabled={disabled} onClick={() => void copyContent()} className="rounded-lg border border-border px-2 py-1.5 text-xs text-gray-300">Copy</button>
            <button type="button" disabled={disabled} onClick={downloadContent} className="rounded-lg border border-border px-2 py-1.5 text-xs text-gray-300">Download</button>
            <button type="button" disabled={disabled} onClick={() => onChange(null)} className="rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:text-white">Remove</button>
          </>}
        </div>
      </div>
      <input ref={inputRef} type="file" accept={accept} disabled={disabled} className="hidden" onChange={(event) => { void loadFile(event.target.files?.[0]); event.target.value = ""; }} />
      {!value ? (
        <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => { event.preventDefault(); setDragActive(false); void loadFile(event.dataTransfer.files?.[0]); }}
          className={`mt-3 flex min-h-24 w-full flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center text-xs ${dragActive ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}>
          <span className="font-medium">Drop {config.label} file here or browse</span>
          <span className="mt-1 text-[10px] text-muted-foreground">{extensionList} · UTF-8 plain text</span>
        </button>
      ) : (
        <div className="mt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span className="max-w-[60%] truncate">{value.fileName}</span>
            <span>{stats.lines} lines · {stats.words} words · {stats.characters} characters</span>
          </div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <button type="button" disabled={disabled || !history.length} onClick={undoEdit} className="rounded border border-border px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Undo</button>
            <button type="button" disabled={disabled || !future.length} onClick={redoEdit} className="rounded border border-border px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Redo</button>
            <button type="button" disabled={disabled || !source} onClick={normalizeDocument} className="rounded border border-primary/40 px-2 py-1 text-[10px] text-primary disabled:opacity-40">Normalize lines & trim trailing spaces</button>
          </div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <input value={findText} onChange={(event) => setFindText(event.target.value)} placeholder="Find exact text" aria-label={"Find text in " + config.label} className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1.5 text-[11px] text-foreground" />
            <input value={replaceText} onChange={(event) => setReplaceText(event.target.value)} placeholder="Replace with" aria-label={"Replace text in " + config.label} className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1.5 text-[11px] text-foreground" />
            <button type="button" disabled={disabled || !findText || !source.includes(findText)} onClick={replaceMatches} className="rounded border border-primary/40 px-2 py-1.5 text-[10px] text-primary disabled:opacity-40">Replace all</button>
          </div>
          <textarea value={source} onChange={(event) => void updateSource(event.target.value)} disabled={disabled} spellCheck={false}
            aria-label={config.label + " source editor"} className="min-h-56 w-full resize-y rounded-lg border border-border bg-background/80 p-3 font-mono text-xs leading-6 text-foreground outline-none focus:border-primary disabled:opacity-50"
            placeholder={"Write " + config.label + " content here..."} />
          <p className="mt-1 text-[10px] text-muted-foreground">Changes in this editor are included in the file sent to Chat AI.</p>
        </div>
      )}
    </section>
  );
}
