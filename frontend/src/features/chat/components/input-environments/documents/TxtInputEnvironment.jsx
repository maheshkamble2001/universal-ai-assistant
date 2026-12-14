import { useRef, useState } from "react";

const MAX_TXT_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TxtInputEnvironment({ value, onChange, disabled = false, onError }) {
  const fileInputRef = useRef(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  function updateText(nextText, record = true) {
    if (record && nextText !== (value?.textContent || "")) {
      setHistory((previous) => [...previous.slice(-99), value?.textContent || ""]);
      setFuture([]);
    }
    setDraft(nextText);
    const blob = new Blob([nextText], { type: "text/plain;charset=utf-8" });
    const reader = new FileReader();
    reader.onload = () => onChange({
      ...(value || {}),
      dataUrl: typeof reader.result === "string" ? reader.result : "",
      fileName: value?.fileName || "document.txt",
      mimeType: "text/plain",
      sizeBytes: blob.size,
      textContent: nextText,
      wordCount: nextText.trim() ? nextText.trim().split(/\s+/).length : 0,
      characterCount: nextText.length,
      lineCount: nextText.length ? nextText.split(/\r\n|\r|\n/).length : 0,
    });
    reader.readAsDataURL(blob);
  }

  function undoEdit() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((items) => items.slice(0, -1));
    setFuture((items) => [...items, value?.textContent || ""]);
    updateText(previous, false);
  }

  function redoEdit() {
    if (!future.length) return;
    const next = future[future.length - 1];
    setFuture((items) => items.slice(0, -1));
    setHistory((items) => [...items, value?.textContent || ""]);
    updateText(next, false);
  }

  function replaceMatches() {
    const current = value?.textContent || "";
    if (!findText) return;
    updateText(current.split(findText).join(replaceText));
  }

  async function loadFile(file) {
    if (!file) return;
    if (!/\.txt$/i.test(file.name || "")) {
      onError?.("TXT Environment accepts .txt files only.");
      return;
    }
    if (file.type && !["text/plain", "application/octet-stream"].includes(file.type)) {
      onError?.("The selected file is not a plain-text TXT file.");
      return;
    }
    if (file.size > MAX_TXT_BYTES) {
      onError?.("A TXT file must be 10 MB or smaller.");
      return;
    }

    try {
      const [textContent, dataUrl] = await Promise.all([
        file.text(),
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read TXT file."));
          reader.onerror = () => reject(new Error("Unable to read TXT file."));
          reader.readAsDataURL(file);
        }),
      ]);
      setDraft(textContent);
      setHistory([]);
      setFuture([]);
      onChange({
        dataUrl,
        fileName: file.name,
        mimeType: "text/plain",
        sizeBytes: file.size,
        textContent,
        wordCount: textContent.trim() ? textContent.trim().split(/\s+/).length : 0,
        characterCount: textContent.length,
        lineCount: textContent.length ? textContent.split(/\r\n|\r|\n/).length : 0,
      });
      onError?.("");
    } catch (error) {
      onError?.(error?.message || "Unable to read TXT file.");
    }
  }

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(value?.textContent || "");
      onError?.("TXT content copied to clipboard.");
    } catch {
      onError?.("Clipboard access was blocked by the browser.");
    }
  }

  function downloadContent() {
    if (!value) return;
    const blob = new Blob([value.textContent || ""], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = value.fileName || "document.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-2 rounded-xl border border-sky-800/70 bg-sky-950/10 p-3" aria-label="TXT input environment">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-sky-200">TXT Input Environment</h3>
          <p className="text-[11px] text-gray-400">Plain-text upload · maximum 10 MB</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={disabled} onClick={() => fileInputRef.current?.click()} className="rounded-lg border border-sky-700 px-3 py-1.5 text-xs text-sky-200 hover:bg-sky-900/40 disabled:opacity-50">
            {value ? "Replace TXT" : "Choose TXT"}
          </button>
          {value && <button type="button" disabled={disabled} onClick={() => { onChange(null); setPreviewOpen(false); }} className="rounded-lg px-2 py-1.5 text-xs text-gray-400 hover:text-white disabled:opacity-50">Remove</button>}
        </div>
      </div>
      <input ref={fileInputRef} type="file" accept=".txt,text/plain" disabled={disabled} className="hidden" onChange={(event) => { void loadFile(event.target.files?.[0]); event.target.value = ""; }} />
      {!value ? (
        <button type="button" disabled={disabled} onClick={() => fileInputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); void loadFile(event.dataTransfer.files?.[0]); }} className={`mt-3 flex min-h-24 w-full flex-col items-center justify-center rounded-lg border border-dashed px-3 py-4 text-center text-xs transition ${dragActive ? "border-sky-400 bg-sky-900/30 text-sky-100" : "border-gray-700 text-gray-400 hover:border-sky-700"}`}>
          <span className="text-xl" aria-hidden="true">📄</span>
          <span className="mt-1 font-medium">Drop a TXT file here or browse</span>
          <span className="mt-1 text-[10px] text-gray-500">UTF-8 and plain-text content is previewed before sending</span>
        </button>
      ) : (
        <div className="mt-3 rounded-lg border border-gray-700 bg-gray-950/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-gray-100">{value.fileName}</p>
              <p className="mt-1 text-[10px] text-gray-500">{formatBytes(value.sizeBytes)} · {value.lineCount} lines · {value.wordCount} words · {value.characterCount} characters</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setPreviewOpen(true)} className="rounded-md border border-gray-700 px-2 py-1 text-[11px] text-gray-300 hover:bg-gray-800">Full preview</button>
              <button type="button" onClick={() => void copyContent()} className="rounded-md border border-gray-700 px-2 py-1 text-[11px] text-gray-300 hover:bg-gray-800">Copy</button>
              <button type="button" onClick={downloadContent} className="rounded-md border border-gray-700 px-2 py-1 text-[11px] text-gray-300 hover:bg-gray-800">Download</button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button type="button" disabled={disabled || !history.length} onClick={undoEdit} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Undo</button>
            <button type="button" disabled={disabled || !future.length} onClick={redoEdit} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Redo</button>
            <input value={findText} onChange={(event) => setFindText(event.target.value)} placeholder="Find text" aria-label="Find text in TXT" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
            <input value={replaceText} onChange={(event) => setReplaceText(event.target.value)} placeholder="Replace with" aria-label="Replace TXT text with" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
            <button type="button" disabled={disabled || !findText} onClick={replaceMatches} className="rounded border border-sky-800 px-2 py-1 text-[10px] text-sky-200 disabled:opacity-40">Replace all</button>
          </div>
          <textarea value={value.textContent || ""} onChange={(event) => updateText(event.target.value)} disabled={disabled} spellCheck="false" aria-label="Edit TXT attachment" className="mt-3 min-h-56 w-full resize-y rounded-md border border-gray-700 bg-black/30 p-3 font-mono text-xs leading-relaxed text-gray-200 outline-none focus:border-sky-600 disabled:opacity-50" />
        </div>
      )}
      {previewOpen && value && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Full TXT preview">
          <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-gray-700 bg-gray-950 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-800 p-3">
              <div className="min-w-0"><h4 className="truncate text-sm font-semibold text-white">{value.fileName}</h4><p className="text-[10px] text-gray-500">{formatBytes(value.sizeBytes)} · {value.lineCount} lines</p></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => void copyContent()} className="rounded-md border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300">Copy</button>
                <button type="button" onClick={downloadContent} className="rounded-md border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300">Download</button>
                <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-md bg-gray-800 px-3 py-1.5 text-xs text-white" aria-label="Close preview">Close ×</button>
              </div>
            </div>
            <textarea readOnly value={value.textContent || ""} className="min-h-0 flex-1 resize-none overflow-auto whitespace-pre-wrap break-words bg-transparent p-4 font-mono text-xs leading-relaxed text-gray-200 outline-none" />
          </div>
        </div>
      )}
    </section>
  );
}
