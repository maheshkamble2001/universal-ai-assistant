import { useMemo, useRef, useState } from "react";

const MAX_MARKDOWN_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderInline(source, keyPrefix) {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|\`[^\`]+\`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = String(source).split(pattern);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (/^\*\*.*\*\*$|^__.*__$/.test(part)) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (/^\*.*\*$|^_.*_$/.test(part)) return <em key={key}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={key} className="rounded bg-black/30 px-1 py-0.5 font-mono text-emerald-200">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={key} href={link[2]} target="_blank" rel="noreferrer noopener" className="text-primary underline">{link[1]}</a>;
    return part;
  });
}

function MarkdownPreview({ source }) {
  const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = [];
  let code = [];
  let inCode = false;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={`p-${blocks.length}`} className="my-2 leading-7">{renderInline(paragraph.join(" "), `p-${blocks.length}`)}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push(<ul key={`ul-${blocks.length}`} className="my-2 list-disc space-y-1 pl-6">{list.map((item, index) => <li key={index}>{renderInline(item, `li-${blocks.length}-${index}`)}</li>)}</ul>);
      list = [];
    }
  };

  lines.forEach((line, index) => {
    if (line.trim().startsWith("```")) {
      flushParagraph(); flushList();
      if (inCode) {
        blocks.push(<pre key={`code-${blocks.length}`} className="my-2 overflow-x-auto rounded-lg bg-black/40 p-3 text-xs leading-6"><code>{code.join("\n")}</code></pre>);
        code = []; inCode = false;
      } else {
        inCode = true;
      }
      return;
    }
    if (inCode) { code.push(line); return; }
    if (!line.trim()) { flushParagraph(); flushList(); return; }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const level = heading[1].length;
      const classes = level === 1 ? "text-2xl" : level === 2 ? "text-xl" : level === 3 ? "text-lg" : "text-base";
      blocks.push(<div key={`h-${index}`} className={`my-3 font-bold ${classes}`}>{renderInline(heading[2], `h-${index}`)}</div>);
      return;
    }
    const item = line.match(/^\s*[-*+]\s+(.+)$/);
    if (item) { flushParagraph(); list.push(item[1]); return; }
    if (/^\s*>\s?/.test(line)) {
      flushParagraph(); flushList();
      blocks.push(<blockquote key={`q-${index}`} className="my-2 border-l-2 border-emerald-600 pl-3 text-gray-300">{renderInline(line.replace(/^\s*>\s?/, ""), `q-${index}`)}</blockquote>);
      return;
    }
    flushList(); paragraph.push(line.trim());
  });
  flushParagraph(); flushList();
  if (inCode) blocks.push(<pre key="code-unclosed" className="my-2 overflow-x-auto rounded-lg bg-black/40 p-3 text-xs"><code>{code.join("\n")}</code></pre>);
  if (!blocks.length) return <p className="text-gray-500">Markdown preview will appear here.</p>;
  return <div className="break-words">{blocks}</div>;
}

export default function MarkdownInputEnvironment({ value, onChange, disabled = false, onError }) {
  const fileInputRef = useRef(null);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const source = String(value?.textContent ?? "");
  const preview = useMemo(() => <MarkdownPreview source={source} />, [source]);

  async function loadFile(file) {
    if (!file) return;
    if (!/\.(md|markdown)$/i.test(file.name || "")) {
      onError?.("Markdown Environment accepts .md and .markdown files only.");
      return;
    }
    if (file.size > MAX_MARKDOWN_BYTES) {
      onError?.("A Markdown file must be 10 MB or smaller.");
      return;
    }
    try {
      const textContent = await file.text();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read Markdown file."));
        reader.onerror = () => reject(new Error("Unable to read Markdown file."));
        reader.readAsDataURL(file);
      });
      onChange({
        dataUrl,
        fileName: file.name,
        mimeType: "text/markdown",
        sizeBytes: file.size,
        textContent,
        wordCount: textContent.trim() ? textContent.trim().split(/\s+/).length : 0,
        characterCount: textContent.length,
        lineCount: textContent.length ? textContent.split(/\r\n|\r|\n/).length : 0,
      });
      onError?.("");
    } catch (error) {
      onError?.(error?.message || "Unable to read Markdown file.");
    }
  }

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(source);
      onError?.("Markdown content copied to clipboard.");
    } catch {
      onError?.("Clipboard access was blocked by the browser.");
    }
  }

  async function shareContent() {
    try {
      if (navigator.share) await navigator.share({ title: value?.fileName || "Markdown", text: source });
      else { await navigator.clipboard.writeText(source); onError?.("Share is unavailable; Markdown content was copied instead."); }
    } catch (error) {
      if (error?.name !== "AbortError") onError?.("Unable to share Markdown content.");
    }
  }

  function downloadContent() {
    const blob = new Blob([source], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = value?.fileName || "document.md";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  function updateSource(nextSource, record = true) {
    if (record && nextSource !== source) {
      setHistory((previous) => [...previous.slice(-99), source]);
      setFuture([]);
    }
    const blob = new Blob([nextSource], { type: "text/markdown;charset=utf-8" });
    const reader = new FileReader();
    reader.onload = () => onChange({
      ...(value || {}),
      dataUrl: typeof reader.result === "string" ? reader.result : "",
      fileName: value?.fileName || "document.md",
      mimeType: "text/markdown",
      sizeBytes: blob.size,
      textContent: nextSource,
      wordCount: nextSource.trim() ? nextSource.trim().split(/\s+/).length : 0,
      characterCount: nextSource.length,
      lineCount: nextSource.length ? nextSource.split(/\r\n|\r|\n/).length : 0,
    });
    reader.readAsDataURL(blob);
  }

  function undoEdit() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((items) => items.slice(0, -1));
    setFuture((items) => [...items, source]);
    updateSource(previous, false);
  }

  function redoEdit() {
    if (!future.length) return;
    const next = future[future.length - 1];
    setFuture((items) => items.slice(0, -1));
    setHistory((items) => [...items, source]);
    updateSource(next, false);
  }

  function applyFormatting(prefix, suffix = "") {
    updateSource(source ? prefix + source + suffix : prefix.trimEnd());
  }

  function replaceMatches() {
    if (!findText) return;
    updateSource(source.split(findText).join(replaceText));
  }

  return (
    <section className="mt-2 rounded-xl border border-emerald-800/70 bg-emerald-950/10 p-3" aria-label="Markdown input environment">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-emerald-200">Markdown Input Environment</h3>
          <p className="text-[11px] text-gray-400">Markdown editor · live rendered preview · maximum 10 MB</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={disabled} onClick={() => fileInputRef.current?.click()} className="rounded-lg border border-emerald-700 px-2.5 py-1.5 text-xs text-emerald-200 hover:bg-emerald-900/40">{value ? "Replace MD" : "Upload MD"}</button>
          {value && <><button type="button" onClick={() => void copyContent()} className="rounded-lg border border-gray-700 px-2 py-1.5 text-xs text-gray-300">Copy</button><button type="button" onClick={() => void shareContent()} className="rounded-lg border border-gray-700 px-2 py-1.5 text-xs text-gray-300">Share</button><button type="button" onClick={downloadContent} className="rounded-lg border border-gray-700 px-2 py-1.5 text-xs text-gray-300">Download</button><button type="button" disabled={disabled} onClick={() => onChange(null)} className="rounded-lg px-2 py-1.5 text-xs text-gray-400 hover:text-white">Remove</button></>}
        </div>
      </div>
      <input ref={fileInputRef} type="file" accept=".md,.markdown,text/markdown,text/x-markdown" disabled={disabled} className="hidden" onChange={(event) => { void loadFile(event.target.files?.[0]); event.target.value = ""; }} />
      {!value && (
        <button type="button" disabled={disabled} onClick={() => fileInputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); void loadFile(event.dataTransfer.files?.[0]); }} className={`mt-3 flex min-h-20 w-full flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center text-xs ${dragActive ? "border-emerald-400 bg-emerald-900/30" : "border-gray-700 text-gray-400 hover:border-emerald-700"}`}>
          <span className="font-medium">Drop a .md file here or browse</span><span className="mt-1 text-[10px] text-gray-500">You can also write Markdown directly in the editor below.</span>
        </button>
      )}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-1 flex items-center justify-between"><label className="text-xs font-medium text-gray-300">Markdown editor</label><span className="text-[10px] text-gray-500">{source.length} characters · {value?.lineCount || 0} lines</span></div>
          <div className="mb-2 flex flex-wrap gap-1">
            <button type="button" disabled={disabled} onClick={() => applyFormatting("# ")} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300">H1</button>
            <button type="button" disabled={disabled} onClick={() => applyFormatting("**", "**")} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300">Bold</button>
            <button type="button" disabled={disabled} onClick={() => applyFormatting("*", "*")} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300">Italic</button>
            <button type="button" disabled={disabled} onClick={() => applyFormatting("- ")} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300">List</button>
            <button type="button" disabled={disabled || !history.length} onClick={undoEdit} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Undo</button>
            <button type="button" disabled={disabled || !future.length} onClick={redoEdit} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Redo</button>
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            <input value={findText} onChange={(event) => setFindText(event.target.value)} placeholder="Find text" aria-label="Find text in Markdown" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
            <input value={replaceText} onChange={(event) => setReplaceText(event.target.value)} placeholder="Replace with" aria-label="Replace Markdown text with" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
            <button type="button" disabled={disabled || !findText} onClick={replaceMatches} className="rounded border border-emerald-800 px-2 py-1 text-[10px] text-emerald-200 disabled:opacity-40">Replace all</button>
          </div>
          <textarea value={source} onChange={(event) => updateSource(event.target.value)} disabled={disabled} spellCheck="false" placeholder={"# Heading\n\nWrite **Markdown** here...\n\n- List item\n- Another item"} className="min-h-56 w-full resize-y rounded-lg border border-gray-700 bg-gray-950/70 p-3 font-mono text-xs leading-6 text-gray-200 outline-none focus:border-emerald-600 disabled:opacity-50" />
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex items-center justify-between"><span className="text-xs font-medium text-gray-300">Rendered preview</span><button type="button" onClick={() => setPreviewOpen((open) => !open)} className="text-[10px] text-emerald-300">{previewOpen ? "Hide preview" : "Show preview"}</button></div>
          {previewOpen && <div className="min-h-56 max-h-[28rem] overflow-auto rounded-lg border border-gray-700 bg-gray-950/70 p-3 text-sm text-gray-200">{preview}</div>}
        </div>
      </div>
      {value && <p className="mt-2 text-[10px] text-gray-500">{value.fileName || "Untitled Markdown"} · {formatBytes(value.sizeBytes || 0)} · Editor changes are included in the attachment sent to AI.</p>}
    </section>
  );
}
