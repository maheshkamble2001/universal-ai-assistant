import { useRef, useState } from "react";

const MAX_BYTES = 10 * 1024 * 1024;
const RTF_MIME = "application/rtf";
const ODT_MIME = "application/vnd.oasis.opendocument.text";

function decodeRtf(source) {
  const slash = String.fromCharCode(92);
  return String(source || "")
    .replace(new RegExp(slash + "'[0-9a-f]{2}", "gi"), (value) => String.fromCharCode(parseInt(value.slice(2), 16)))
    .replace(new RegExp(slash + "u(-?\\d+)\\??", "g"), (_match, value) => String.fromCharCode((Number(value) + 65536) % 65536))
    .replace(new RegExp(slash + "(par|line)\\b ?", "gi"), "\n")
    .replace(new RegExp(slash + "tab\\b ?", "gi"), "\t")
    .replace(new RegExp(slash + "([\\\\{}])", "g"), "$1")
    .replace(new RegExp(slash + "[a-zA-Z]+-?\\d* ?", "g"), "")
    .replace(/[{}]/g, "")
    .replace(/\r/g, "");
}

function encodeRtf(text) {
  const slash = String.fromCharCode(92);
  const escaped = String(text).replace(/[\\\\{}]/g, (char) => slash + char)
    .replace(/\r\n|\r|\n/g, slash + "par ")
    .replace(/\t/g, slash + "tab ");
  const unicodeSafe = Array.from(escaped).map((char) => {
    const code = char.codePointAt(0);
    if (code <= 0x7f) return char;
    if (code <= 0xffff) return slash + "u" + (code > 32767 ? code - 65536 : code) + "?";
    const adjusted = code - 0x10000;
    const high = 0xd800 + (adjusted >> 10), low = 0xdc00 + (adjusted & 0x3ff);
    return slash + "u" + (high - 65536) + "?" + slash + "u" + (low - 65536) + "?";
  }).join("");
  return "{" + slash + "rtf1" + slash + "ansi" + slash + "deff0 {" + slash + "fonttbl {" + slash + "f0 Arial;}}" + slash + "viewkind4" + slash + "f0" + slash + "fs22 " + unicodeSafe + "}";
}

function makeDataUrl(text, mimeType) {
  const blob = new Blob([text], { type: mimeType + ";charset=utf-8" });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare document."));
    reader.onerror = () => reject(new Error("Unable to prepare document."));
    reader.readAsDataURL(blob);
  });
}

export function RtfInputEnvironment({ value, onChange, disabled = false, onError }) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [editorMode, setEditorMode] = useState("text");
  const [sourceDraft, setSourceDraft] = useState("");
  const revisionRef = useRef(0);
  const text = value?.textContent || "";

  async function load(file) {
    if (!file) return;
    if (!/\.rtf$/i.test(file.name || "")) return onError?.("RTF Environment accepts .rtf files only.");
    if (file.size > MAX_BYTES) return onError?.("An RTF file must be 10 MB or smaller.");
    try {
      const raw = await file.text();
      if (!new RegExp("^\\\\{" + String.fromCharCode(92) + "rtf[0-9]?", "i").test(raw.slice(0, 32))) throw new Error("The selected file does not have a valid RTF signature.");
      const textContent = decodeRtf(raw);
      revisionRef.current += 1;
      setSourceDraft(raw);
      setEditorMode("text");
      setHistory([]);
      setFuture([]);
      onChange({ dataUrl: await makeDataUrl(raw, RTF_MIME), fileName: file.name, mimeType: RTF_MIME, sizeBytes: file.size, textContent, wordCount: textContent.trim() ? textContent.trim().split(/\s+/).length : 0, characterCount: textContent.length, lineCount: textContent ? textContent.split(/\r\n|\r|\n/).length : 0 });
      onError?.("");
    } catch (error) { onError?.(error?.message || "Unable to read RTF file."); }
  }

  async function edit(next, recordHistory = true) {
    if (new Blob([next]).size > MAX_BYTES) return onError?.("Edited RTF content must remain within 10 MB.");
    if (recordHistory && next !== text) {
      setHistory((items) => [...items.slice(-99), text]);
      setFuture([]);
    }
    const revision = ++revisionRef.current;
    try {
      const raw = encodeRtf(next);
      const dataUrl = await makeDataUrl(raw, RTF_MIME);
      if (revision !== revisionRef.current) return;
      setSourceDraft(raw);
      onChange({ ...value, dataUrl, mimeType: RTF_MIME, sizeBytes: new Blob([raw]).size, textContent: next, wordCount: next.trim() ? next.trim().split(/\s+/).length : 0, characterCount: next.length, lineCount: next ? next.split(/\r\n|\r|\n/).length : 0, edited: true });
      onError?.("");
    } catch (error) { if (revision === revisionRef.current) onError?.(error?.message || "Unable to update RTF content."); }
  }

  function undoEdit() {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((items) => items.slice(0, -1));
    setFuture((items) => [...items, text]);
    void edit(previous, false);
  }

  function redoEdit() {
    if (!future.length) return;
    const next = future[future.length - 1];
    setFuture((items) => items.slice(0, -1));
    setHistory((items) => [...items.slice(-99), text]);
    void edit(next, false);
  }

  function replaceMatches() {
    if (!findText) return;
    void edit(text.split(findText).join(replaceText));
  }

  async function applyRtfSource() {
    const raw = sourceDraft;
    if (!/^\\rtf[0-9]?/i.test(raw.trimStart())) return onError?.("RTF source must begin with a valid RTF header.");
    let depth = 0;
    let escaped = false;
    for (const char of raw) {
      if (escaped) { escaped = false; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
      if (depth < 0) return onError?.("RTF source has an unmatched closing brace.");
    }
    if (depth !== 0) return onError?.("RTF source has unclosed groups.");
    if (new Blob([raw]).size > MAX_BYTES) return onError?.("Edited RTF source must remain within 10 MB.");
    const revision = ++revisionRef.current;
    try {
      const dataUrl = await makeDataUrl(raw, RTF_MIME);
      if (revision !== revisionRef.current) return;
      const textContent = decodeRtf(raw);
      setHistory([]);
      setFuture([]);
      onChange({ ...value, dataUrl, mimeType: RTF_MIME, sizeBytes: new Blob([raw]).size, textContent, wordCount: textContent.trim() ? textContent.trim().split(/\\s+/).length : 0, characterCount: textContent.length, lineCount: textContent ? textContent.split(/\\r\\n|\\r|\\n/).length : 0, edited: true });
      onError?.("");
      setEditorMode("text");
    } catch (error) { onError?.(error?.message || "Unable to apply RTF source."); }
  }

  function download() {
    if (!value?.dataUrl) return;
    const anchor = document.createElement("a");
    anchor.href = value.dataUrl;
    anchor.download = value.fileName || "document.rtf";
    anchor.click();
  }

  return <section className="mt-2 rounded-xl border border-violet-800/70 bg-violet-950/10 p-3" aria-label="RTF input environment">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-violet-200">RTF Input Environment</h3><p className="text-[11px] text-gray-400">Rich Text Format · extracted text preview and editor · maximum 10 MB</p></div>
      <div className="flex gap-1.5"><button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="rounded-lg border border-violet-700 px-3 py-1.5 text-xs text-violet-200">{value ? "Replace RTF" : "Upload RTF"}</button>{value && <button type="button" disabled={disabled} onClick={download} className="rounded-lg border border-gray-700 px-2 py-1.5 text-xs text-gray-300">Download</button>}{value && <button type="button" disabled={disabled} onClick={() => onChange(null)} className="rounded-lg px-2 py-1.5 text-xs text-gray-400">Remove</button>}</div>
    </div>
    <input ref={inputRef} type="file" accept=".rtf,application/rtf,text/rtf" className="hidden" disabled={disabled} onChange={(event) => { void load(event.target.files?.[0]); event.target.value = ""; }} />
    {!value ? <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); void load(event.dataTransfer.files?.[0]); }} className={`mt-3 flex min-h-20 w-full items-center justify-center rounded-lg border border-dashed text-xs ${dragActive ? "border-violet-400 bg-violet-900/30" : "border-gray-700 text-gray-400"}`}>Drop an RTF file here or browse</button> :
      <div className="mt-3">
        <p className="mb-2 text-[10px] text-gray-400">{value.fileName} · {value.wordCount || 0} words · {value.lineCount || 0} lines · {value.characterCount || 0} characters</p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={disabled} onClick={() => setEditorMode("text")} className={`rounded border px-2 py-1 text-[10px] ${editorMode === "text" ? "border-violet-700 text-violet-200" : "border-gray-700 text-gray-400"}`}>Text editor</button>
          <button type="button" disabled={disabled} onClick={() => { setSourceDraft(value?.dataUrl ? new TextDecoder("utf-8").decode(Uint8Array.from(atob(value.dataUrl.split(",")[1] || ""), (character) => character.charCodeAt(0))) : ""); setEditorMode("source"); }} className={`rounded border px-2 py-1 text-[10px] ${editorMode === "source" ? "border-violet-700 text-violet-200" : "border-gray-700 text-gray-400"}`}>RTF source</button>
          <button type="button" disabled={disabled || !history.length || editorMode !== "text"} onClick={undoEdit} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Undo</button>
          <button type="button" disabled={disabled || !future.length || editorMode !== "text"} onClick={redoEdit} className="rounded border border-gray-700 px-2 py-1 text-[10px] text-gray-300 disabled:opacity-40">Redo</button>
          <input value={findText} disabled={editorMode !== "text"} onChange={(event) => setFindText(event.target.value)} placeholder="Find text" aria-label="Find text in RTF" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
          <input value={replaceText} disabled={editorMode !== "text"} onChange={(event) => setReplaceText(event.target.value)} placeholder="Replace with" aria-label="Replace RTF text with" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
          <button type="button" disabled={disabled || editorMode !== "text" || !findText || !text.includes(findText)} onClick={replaceMatches} className="rounded border border-violet-800 px-2 py-1 text-[10px] text-violet-200 disabled:opacity-40">Replace all</button>
        </div>
        {editorMode === "text" ? <>
          <textarea value={text} onChange={(event) => void edit(event.target.value)} disabled={disabled} spellCheck={false} aria-label="RTF extracted text editor" className="min-h-56 w-full rounded-lg border border-gray-700 bg-gray-950/80 p-3 font-mono text-xs leading-6 text-gray-200" />
          <p className="mt-1 text-[10px] text-gray-500">Text editing regenerates a simple RTF document and does not retain the original rich formatting. To preserve and manually adjust formatting codes, use the RTF source editor.</p>
        </> : <>
          <textarea value={sourceDraft} onChange={(event) => setSourceDraft(event.target.value)} disabled={disabled} spellCheck={false} aria-label="RTF source editor" className="min-h-72 w-full rounded-lg border border-gray-700 bg-gray-950/80 p-3 font-mono text-xs leading-5 text-gray-200" />
          <div className="mt-2 flex justify-end"><button type="button" disabled={disabled || !sourceDraft.trim()} onClick={() => void applyRtfSource()} className="rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Apply RTF source</button></div>
          <p className="mt-1 text-[10px] text-gray-500">This source editor keeps RTF control groups, styles, tables and embedded resource references unless you change or remove them. The source is checked for a valid header and balanced groups before applying.</p>
        </>}
      </div>}
  </section>;
}

export function OdtInputEnvironment({ value, onChange, disabled = false, onError }) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);

  async function load(file) {
    if (!file) return;
    if (!/\.odt$/i.test(file.name || "")) return onError?.("ODT Environment accepts .odt files only.");
    if (file.size > MAX_BYTES) return onError?.("An ODT file must be 10 MB or smaller.");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("The selected file is not a valid OpenDocument ZIP package.");
      const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read ODT file.")); reader.onerror = () => reject(new Error("Unable to read ODT file.")); reader.readAsDataURL(file); });
      onChange({ dataUrl, fileName: file.name, mimeType: ODT_MIME, sizeBytes: file.size, textContent: "", previewStatus: "pending-server-extraction" });
      onError?.("");
    } catch (error) { onError?.(error?.message || "Unable to read ODT file."); }
  }

  function download() {
    if (!value?.dataUrl) return;
    const anchor = document.createElement("a"); anchor.href = value.dataUrl; anchor.download = value.fileName || "document.odt"; anchor.click();
  }

  return <section className="mt-2 rounded-xl border border-orange-800/70 bg-orange-950/10 p-3" aria-label="ODT input environment">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-orange-200">ODT Input Environment</h3><p className="text-[11px] text-gray-400">OpenDocument Text · package validation · secure server-side text extraction</p></div>
      <div className="flex gap-1.5"><button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="rounded-lg border border-orange-700 px-3 py-1.5 text-xs text-orange-200">{value ? "Replace ODT" : "Upload ODT"}</button>{value && <button type="button" disabled={disabled} onClick={download} className="rounded-lg border border-gray-700 px-2 py-1.5 text-xs text-gray-300">Download</button>}{value && <button type="button" disabled={disabled} onClick={() => onChange(null)} className="rounded-lg px-2 py-1.5 text-xs text-gray-400">Remove</button>}</div>
    </div>
    <input ref={inputRef} type="file" accept=".odt,application/vnd.oasis.opendocument.text" className="hidden" disabled={disabled} onChange={(event) => { void load(event.target.files?.[0]); event.target.value = ""; }} />
    {!value ? <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); void load(event.dataTransfer.files?.[0]); }} className={`mt-3 flex min-h-20 w-full items-center justify-center rounded-lg border border-dashed text-xs ${dragActive ? "border-orange-400 bg-orange-900/30" : "border-gray-700 text-gray-400"}`}>Drop an ODT file here or browse</button> :
      <div className="mt-3 rounded-lg border border-gray-700 bg-gray-950/60 p-3"><p className="text-xs font-medium text-gray-200">{value.fileName}</p><p className="mt-1 text-[10px] text-gray-400">{(value.sizeBytes / 1024).toFixed(1)} KB · OpenDocument ZIP signature verified</p><p className="mt-2 rounded-md bg-orange-950/30 p-2 text-[11px] leading-5 text-orange-100/80">ODT text is extracted securely by the backend when you send this attachment. The original ODT package and formatting are preserved; an in-browser content editor is not available for this binary format.</p></div>}
  </section>;
}
