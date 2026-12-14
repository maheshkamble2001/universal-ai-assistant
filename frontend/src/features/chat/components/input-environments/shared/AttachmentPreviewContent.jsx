import React, { useEffect, useMemo, useState } from "react";
import SpreadsheetPreview from "./SpreadsheetPreview.jsx";
import PresentationPreview from "./PresentationPreview.jsx";

function decodeDataUrl(dataUrl) {
  try {
    const [header, payload] = String(dataUrl || "").split(",", 2);
    if (!payload) return "";
    if (/;base64/i.test(header)) {
      const binary = atob(payload);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
    return decodeURIComponent(payload);
  } catch {
    return "";
  }
}

function parseCsv(source) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let index = 0; index < source.length && rows.length < 101; index += 1) {
    const character = source[index];
    if (character === '"' && quoted && source[index + 1] === '"') { cell += '"'; index += 1; }
    else if (character === '"') quoted = !quoted;
    else if (character === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += character;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.slice(0, 100).map((values) => values.slice(0, 20));
}


function formatStructuredPreview(source, extension) {
  if (extension === "json") {
    try { return { valid: true, content: JSON.stringify(JSON.parse(source), null, 2), message: "Valid JSON" }; }
    catch (error) { return { valid: false, content: source, message: error.message || "Invalid JSON" }; }
  }
  if (extension === "xml") {
    try {
      const parsed = new DOMParser().parseFromString(source, "application/xml");
      const parserError = parsed.querySelector("parsererror");
      if (parserError) return { valid: false, content: source, message: parserError.textContent || "Invalid XML" };
      const serialized = new XMLSerializer().serializeToString(parsed);
      return { valid: true, content: serialized.replace(/>\s*</g, ">\n<"), message: "Valid XML" };
    } catch (error) { return { valid: false, content: source, message: error.message || "Invalid XML" }; }
  }
  return null;
}

function FileDetails({ item, note }) {
  return <div className="mx-auto max-w-xl rounded-xl border border-gray-700 bg-gray-900/70 p-5 text-sm">
    <p className="font-semibold text-gray-100">{item.fileName || "Attachment"}</p>
    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-400">
      <dt>File type</dt><dd className="break-all text-gray-300">{item.mimeType || "Unknown"}</dd>
      <dt>File size</dt><dd className="text-gray-300">{Number.isFinite(item.sizeBytes) ? `${(item.sizeBytes / 1024).toFixed(1)} KB` : "Unknown"}</dd>
    </dl>
    <p className="mt-4 text-xs leading-5 text-gray-400">{note}</p>
  </div>;
}

function HtmlDocumentEnvironment({ item, source, onReplace }) {
  const [draft, setDraft] = useState(source);
  const [mode, setMode] = useState("preview");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  useEffect(() => { setDraft(source); setMode("preview"); setSaveError(""); }, [item, source]);
  async function saveChanges() {
    if (!onReplace) return;
    setSaving(true); setSaveError("");
    try {
      const blob = new Blob([draft], { type: "text/html;charset=utf-8" });
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare edited HTML."));
        reader.onerror = () => reject(new Error("Unable to prepare edited HTML."));
        reader.readAsDataURL(blob);
      });
      onReplace({ ...item, dataUrl, textContent: draft, mimeType: "text/html", sizeBytes: blob.size, edited: true });
      setMode("preview");
    } catch (error) { setSaveError(error?.message || "Unable to save HTML changes."); }
    finally { setSaving(false); }
  }
  return <div className="overflow-hidden rounded-xl border border-gray-700">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 bg-gray-900 p-2">
      <div className="flex gap-1">
        <button type="button" onClick={() => setMode("preview")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "preview" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Live preview</button>
        <button type="button" onClick={() => setMode("editor")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "editor" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>HTML editor</button>
      </div>
      <span className="text-[11px] text-gray-500">{new Blob([draft]).size.toLocaleString()} bytes</span>
    </div>
    {mode === "editor" ? <div className="p-3">
      <textarea value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} aria-label="HTML source editor" className="min-h-[60vh] w-full resize-y rounded-lg border border-gray-700 bg-gray-950 p-3 font-mono text-xs leading-5 text-gray-200 outline-none focus:border-emerald-600" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs text-amber-300">Scripts are disabled in the live preview for safety.</p>
        <button type="button" onClick={() => void saveChanges()} disabled={!onReplace || saving || draft === source} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{saving ? "Saving…" : "Save changes to input"}</button>
      </div>
      {saveError && <p role="alert" className="mt-2 text-xs text-red-300">{saveError}</p>}
    </div> : <iframe title={item.fileName || "HTML live preview"} srcDoc={draft} sandbox="" referrerPolicy="no-referrer" className="h-[72vh] w-full bg-white" />}
  </div>;
}

export default function AttachmentPreviewContent({ item, onReplace }) {
  const name = String(item?.fileName || "").toLowerCase();
  const mime = String(item?.mimeType || "").toLowerCase();
  const decoded = useMemo(() => item?.textContent || (item?.dataUrl && (
    mime.startsWith("text/") || /\.(eml|csv|json|xml|ya?ml|sql|tex|md|mdx|txt|log|js|jsx|ts|tsx|py|java|c|cpp|cs|go|rs|php|rb|css|scss|sh|ps1|toml|ini|prisma|graphql|html|xhtml|csv)$/i.test(name)
  ) ? decodeDataUrl(item.dataUrl) : ""), [item, mime, name]);
  const codeLike = /\.(js|jsx|mjs|cjs|ts|tsx|py|java|c|h|cpp|hpp|cs|go|rs|php|rb|css|scss|vue|svelte|sh|bash|ps1|bat|sql|tex|prisma|graphql|json|xml|ya?ml|toml|ini|md|mdx|txt|log)$/i.test(name);
  const csvRows = useMemo(() => /\.csv$/i.test(name) && decoded ? parseCsv(decoded) : [], [name, decoded]);
  const structuredPreview = useMemo(() => {
    const extension = name.endsWith(".json") ? "json" : name.endsWith(".xml") ? "xml" : "";
    return extension && decoded ? formatStructuredPreview(decoded, extension) : null;
  }, [name, decoded]);

  if (structuredPreview) {
    return <div className="overflow-hidden rounded-lg border border-gray-800">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 bg-gray-900 px-3 py-2 text-[11px]">
        <span className="text-gray-400">{item.fileName} · structured data preview</span>
        <span className={structuredPreview.valid ? "text-emerald-300" : "text-amber-300"}>{structuredPreview.message}</span>
      </div>
      <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words bg-gray-950 p-4 font-mono text-xs leading-5 text-gray-200">{structuredPreview.content}</pre>
    </div>;
  }
  if (decoded && codeLike) {
    return <div className="overflow-hidden rounded-lg border border-gray-800">
      <div className="border-b border-gray-800 bg-gray-900 px-3 py-2 text-[11px] text-gray-400">{item.fileName} · source/text preview</div>
      <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words bg-gray-950 p-4 font-mono text-xs leading-5 text-gray-200">{decoded}</pre>
    </div>;
  }
  if (/\.csv$/i.test(name) && csvRows.length) {
    return <div className="max-h-[70vh] overflow-auto rounded-lg border border-gray-700">
      <p className="sticky top-0 bg-gray-900 px-3 py-2 text-xs text-gray-400">CSV table preview · first {csvRows.length} rows · up to 20 columns</p>
      <table className="min-w-full border-collapse text-left text-xs">
        <tbody>{csvRows.map((row, rowIndex) => <tr key={rowIndex} className={rowIndex === 0 ? "bg-emerald-950/50 text-emerald-100" : "text-gray-300"}>
          {row.map((cell, cellIndex) => rowIndex === 0
            ? <th key={cellIndex} className="border border-gray-800 px-3 py-2 font-semibold">{cell}</th>
            : <td key={cellIndex} className="max-w-64 border border-gray-800 px-3 py-2">{cell}</td>)}
        </tr>)}</tbody>
      </table>
      {decoded.split(/\\r?\\n/).length > 100 && <p className="p-2 text-center text-[11px] text-gray-500">Preview limited to the first 100 rows.</p>}
    </div>;
  }
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return item.dataUrl ? <iframe title={item.fileName || "PDF preview"} src={item.dataUrl} className="h-[72vh] w-full rounded-lg bg-white" /> : <FileDetails item={item} note="PDF preview cannot open because the file data is unavailable." />;
  }
  if (mime.startsWith("image/") && item.dataUrl) return <img src={item.dataUrl} alt={item.fileName || "Image attachment"} className="mx-auto max-h-[72vh] max-w-full object-contain" />;
  if (mime.startsWith("audio/") && item.dataUrl) return <audio controls src={item.dataUrl} className="w-full" />;
  if (mime.startsWith("video/") && item.dataUrl) return <video controls src={item.dataUrl} className="max-h-[72vh] w-full" />;
  if ((mime === "text/html" || mime === "application/xhtml+xml" || /\.(html?|xhtml)$/i.test(name)) && (decoded || item.dataUrl)) {
    return <HtmlDocumentEnvironment item={item} source={decoded || decodeDataUrl(item.dataUrl)} onReplace={onReplace} />;
  }
  if (decoded && /\.eml$/i.test(name)) {
    const headersEnd = decoded.search(/\\r?\\n\\r?\\n/);
    const headers = headersEnd >= 0 ? decoded.slice(0, headersEnd) : decoded;
    const body = headersEnd >= 0 ? decoded.slice(headersEnd).trim() : "No message body was found.";
    return <div className="max-h-[72vh] overflow-auto rounded-lg border border-gray-700 p-4 text-xs text-gray-200">
      <p className="mb-2 font-semibold text-emerald-300">Email headers</p><pre className="whitespace-pre-wrap break-words text-gray-400">{headers}</pre>
      <p className="mb-2 mt-4 font-semibold text-emerald-300">Message body (raw MIME)</p><pre className="whitespace-pre-wrap break-words">{body}</pre>
    </div>;
  }
  if (/\.(xlsx|ods)$/i.test(name)) return <SpreadsheetPreview item={item} onReplace={onReplace} />;
  if (/\.pptx$/i.test(name)) return <PresentationPreview item={item} />;
  if (/\.(msg|pst|mbox|mbx)$/i.test(name)) return <FileDetails item={item} note="This mail container is attached. Its structured message parser is not connected to this preview yet; the original file remains available to download and send to AI." />;
  if (/\.(epub|mhtml|mht|zip|tar|tgz|gz)$/i.test(name)) return <FileDetails item={item} note="This is a packaged/archive format. A safe content renderer is not connected yet; the original file remains available to download and send to AI." />;
  if (decoded) return <pre className="max-h-[72vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-950 p-4 font-mono text-xs text-gray-200">{decoded}</pre>;
  return <FileDetails item={item} note="A dedicated content preview is not available for this format yet. You can still download or share the original attachment." />;
}
