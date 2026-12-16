import { useEffect, useMemo, useRef, useState } from "react";

const MAX_BYTES = 10 * 1024 * 1024;
const RTF_MIME = "application/rtf";
const ODT_MIME = "application/vnd.oasis.opendocument.text";

export function decodeRtf(source) {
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

function escapeRtfHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
export function renderRtfPreview(source) {
  const input = String(source || "");
  if (!/^\s*\{\\rtf[0-9]?/i.test(input)) return "";
  const stack = [];
  let state = { bold: false, italic: false, underline: false, strike: false, fontSize: 11 };
  let html = "", buffer = "";
  const flush = () => {
    if (!buffer) return;
    let value = escapeRtfHtml(buffer);
    const styles = [];
    if (state.fontSize !== 11) styles.push("font-size:" + Math.max(6, Math.min(72, state.fontSize)) + "pt");
    if (styles.length) value = '<span style="' + styles.join(";") + '">' + value + "</span>";
    if (state.bold) value = "<strong>" + value + "</strong>";
    if (state.italic) value = "<em>" + value + "</em>";
    if (state.underline) value = "<u>" + value + "</u>";
    if (state.strike) value = "<s>" + value + "</s>";
    html += value; buffer = "";
  };
  for (let i = 0; i < input.length;) {
    const c = input[i];
    if (c === "{") { flush(); stack.push({ ...state }); i++; continue; }
    if (c === "}") { flush(); state = stack.pop() || state; i++; continue; }
    if (c !== "\\") { if (c !== "\r" && c !== "\n") buffer += c; i++; continue; }
    flush(); i++;
    if (i >= input.length) break;
    const n = input[i];
    if (n === "'" && /^[0-9a-f]{2}$/i.test(input.slice(i + 1, i + 3))) { buffer += String.fromCharCode(parseInt(input.slice(i + 1, i + 3), 16)); i += 3; continue; }
    if (n === "\\" || n === "{" || n === "}") { buffer += n; i++; continue; }
    if (n === "~") { buffer += "\u00a0"; i++; continue; }
    if (n === "_") { buffer += "\u2011"; i++; continue; }
    if (n === "*") { i++; continue; }
    if (!/[a-z]/i.test(n)) { i++; continue; }
    const match = /^[a-z]+-?\d*/i.exec(input.slice(i));
    if (!match) { i++; continue; }
    const token = match[0].toLowerCase(); i += match[0].length;
    let word = token, num = null;
    const parsed = /^([a-z]+)(-?\d+)$/.exec(token);
    if (parsed) { word = parsed[1]; num = Number(parsed[2]); }
    if (input[i] === " ") i++;
    if (word === "b") state.bold = num !== 0;
    else if (word === "i") state.italic = num !== 0;
    else if (word === "ul" || word === "uldb") state.underline = num !== 0;
    else if (word === "ulnone") state.underline = false;
    else if (word === "strike") state.strike = num !== 0;
    else if (word === "fs" && Number.isFinite(num)) state.fontSize = num / 2;
    else if (word === "plain") state = { bold: false, italic: false, underline: false, strike: false, fontSize: 11 };
    else if (word === "par" || word === "line") html += "<br>";
    else if (word === "tab") html += "&emsp;";
    else if (word === "emdash") html += "&mdash;";
    else if (word === "endash") html += "&ndash;";
    else if (word === "bullet") html += "&bull;";
    else if (word === "u" && Number.isFinite(num)) { html += escapeRtfHtml(String.fromCharCode((num + 65536) % 65536)); if (input[i] === "?") i++; }
  }
  flush();
  return '<div style="white-space:normal;overflow-wrap:anywhere;line-height:1.7">' + html + "</div>";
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

function decodeRtfSourceDataUrl(dataUrl) {
  try { const payload = String(dataUrl || "").split(",")[1] || ""; return new TextDecoder("utf-8").decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))); }
  catch { return ""; }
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

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare document."));
    reader.onerror = () => reject(new Error("Unable to prepare document."));
    reader.readAsDataURL(blob);
  });
}

async function readOdtPackage(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = Math.max(0, bytes.length - 65557);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= start; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error("Invalid ODT ZIP directory.");
  const count = view.getUint16(end + 10, true);
  const centralOffset = view.getUint32(end + 16, true);
  const centralSize = view.getUint32(end + 12, true);
  if (!count || count > 500 || count === 0xffff || centralOffset + centralSize > end) throw new Error("ODT package exceeds supported ZIP limits.");
  const entries = [];
  let cursor = centralOffset, expanded = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("ODT central directory is malformed.");
    const flags = view.getUint16(cursor + 8, true), method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true), size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!name || name.startsWith("/") || /^[a-zA-Z]:/.test(name) || name.split("/").some((part) => part === ".." || part === ".")) throw new Error("ODT contains an unsafe package path.");
    if (flags & 1 || ![0, 8].includes(method) || size > MAX_BYTES || expanded + size > 30 * 1024 * 1024 || (compressedSize && size / compressedSize > 100)) throw new Error("ODT package uses unsupported compression or exceeds safe extraction limits.");
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("ODT local entry header is malformed.");
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataOffset, dataOffset + compressedSize);
    let content;
    if (method === 0) content = compressed.slice();
    else {
      if (typeof DecompressionStream === "undefined") throw new Error("This browser cannot decompress ODT packages.");
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const reader = stream.getReader();
      const chunks = [];
      let actualSize = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          actualSize += value.byteLength;
          if (actualSize > size || actualSize > MAX_BYTES) {
            await reader.cancel();
            throw new Error("ODT entry expands beyond its declared or permitted size.");
          }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      if (actualSize !== size) throw new Error("ODT entry size validation failed.");
      content = new Uint8Array(actualSize);
      let outputOffset = 0;
      for (const chunk of chunks) { content.set(chunk, outputOffset); outputOffset += chunk.byteLength; }
    }
    if (content.length !== size) throw new Error("ODT entry size validation failed.");
    expanded += content.length;
    entries.push({ name, bytes: content });
  }
  return entries;
}

export async function extractOdtTextFromBytes(inputBytes) {
  const bytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error("ODT attachment must be between 1 byte and 10 MB.");
  const entries = await readOdtPackage(bytes);
  const mimeEntry = entries.find((entry) => entry.name === "mimetype");
  const contentEntry = entries.find((entry) => entry.name === "content.xml");
  if (new TextDecoder().decode(mimeEntry?.bytes || new Uint8Array()).trim() !== ODT_MIME || !contentEntry) throw new Error("The attachment is not a valid OpenDocument Text package.");
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(contentEntry.bytes);
  if (/<!\\s*(?:DOCTYPE|ENTITY)\\b/i.test(xml)) throw new Error("ODT XML external declarations are not allowed.");
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.querySelector("parsererror")) throw new Error("ODT content.xml is malformed.");
  const textNodes = [...parsed.getElementsByTagNameNS("urn:oasis:names:tc:opendocument:xmlns:text:1.0", "*")];
  const blocks = [];
  for (const node of textNodes) {
    if (node.localName !== "p" && node.localName !== "h") continue;
    const value = node.textContent || "";
    if (value.trim()) blocks.push(value);
  }
  const text = blocks.join("\\n").trim();
  if (!text) throw new Error("No readable text was found in the ODT document.");
  if (text.length > 50000) throw new Error("ODT extracted text exceeds the 50,000 character preview limit.");
  return text;
}
function buildOdtPreviewBlocks(xml) {
  if (!xml || /<!\\s*(?:DOCTYPE|ENTITY)\\b/i.test(xml)) return [];
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.querySelector("parsererror")) return [];
  const textNs = "urn:oasis:names:tc:opendocument:xmlns:text:1.0";
  const blocks = [];
  const root = parsed.getElementsByTagName("office:text")[0] || parsed.documentElement;
  const walk = (node) => {
    for (const child of Array.from(node.children || [])) {
      if (child.namespaceURI === textNs && (child.localName === "p" || child.localName === "h")) {
        const content = child.textContent || "";
        if (content.trim()) blocks.push({
          type: child.localName,
          level: Number(child.getAttributeNS(textNs, "outline-level") || 1),
          text: content
        });
      } else if (child.localName !== "table" && child.localName !== "table-row" && child.localName !== "table-cell") {
        walk(child);
      } else {
        walk(child);
      }
    }
  };
  walk(root);
  return blocks;
}

function crc32Bytes(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createOdtPackage(entries) {
  const encoder = new TextEncoder();
  const ordered = [...entries].sort((a, b) => a.name === "mimetype" ? -1 : b.name === "mimetype" ? 1 : 0);
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const entry of ordered) {
    const name = encoder.encode(entry.name), data = entry.bytes instanceof Uint8Array ? entry.bytes : encoder.encode(entry.bytes);
    const crc = crc32Bytes(data), local = new Uint8Array(30 + name.length + data.length), lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true); local.set(name, 30); local.set(data, 30 + name.length);
    const central = new Uint8Array(46 + name.length), cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); central.set(name, 46);
    localParts.push(local); centralParts.push(central); offset += local.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, ordered.length, true); ev.setUint16(10, ordered.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, end], { type: ODT_MIME });
}

export function RtfInputEnvironment({ value, onChange, disabled = false, onError }) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [editorMode, setEditorMode] = useState("preview");
  const [sourceDraft, setSourceDraft] = useState("");
  const revisionRef = useRef(0);
  const text = value?.textContent || "";

  async function load(file) {
    if (!file) return;
    if (!/\.rtf$/i.test(file.name || "")) return onError?.("RTF Environment accepts .rtf files only.");
    if (file.size > MAX_BYTES) return onError?.("An RTF file must be 10 MB or smaller.");
    try {
      const raw = await file.text();
      if (!/^\\s*\\{\\\\rtf[0-9]?/i.test(raw)) throw new Error("The selected file does not have a valid RTF signature.");
      const textContent = decodeRtf(raw);
      revisionRef.current += 1;
      setSourceDraft(raw);
      setEditorMode("preview");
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
      onChange({ ...value, dataUrl, mimeType: RTF_MIME, sizeBytes: new Blob([raw]).size, textContent, wordCount: textContent.trim() ? textContent.trim().split(/\s+/).length : 0, characterCount: textContent.length, lineCount: textContent ? textContent.split(/\r\n|\r|\n/).length : 0, edited: true });
      onError?.("");
      setEditorMode("preview");
    } catch (error) { onError?.(error?.message || "Unable to apply RTF source."); }
  }

  function download() {
    if (!value?.dataUrl) return;
    const anchor = document.createElement("a");
    anchor.href = value.dataUrl;
    anchor.download = value.fileName || "document.rtf";
    anchor.click();
  }

  return <section className="mt-2 rounded-xl border border-border bg-card p-3" aria-label="RTF input environment">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-primary">RTF Input Environment</h3><p className="text-[11px] text-muted-foreground">Rich Text Format · extracted text preview and editor · maximum 10 MB</p></div>
      <div className="flex gap-1.5"><button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="rounded-lg border border-primary/40 px-3 py-1.5 text-xs text-primary">{value ? "Replace RTF" : "Upload RTF"}</button>{value && <button type="button" disabled={disabled} onClick={download} className="rounded-lg border border-border px-2 py-1.5 text-xs text-foreground">Download</button>}{value && <button type="button" disabled={disabled} onClick={() => onChange(null)} className="rounded-lg px-2 py-1.5 text-xs text-muted-foreground">Remove</button>}</div>
    </div>
    <input ref={inputRef} type="file" accept=".rtf,application/rtf,text/rtf" className="hidden" disabled={disabled} onChange={(event) => { void load(event.target.files?.[0]); event.target.value = ""; }} />
    {!value ? <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); void load(event.dataTransfer.files?.[0]); }} className={`mt-3 flex min-h-20 w-full items-center justify-center rounded-lg border border-dashed text-xs ${dragActive ? "border-primary bg-primary/10" : "border-border text-muted-foreground"}`}>Drop an RTF file here or browse</button> :
      <div className="mt-3">
        <p className="mb-2 text-[10px] text-muted-foreground">{value.fileName} · {value.wordCount || 0} words · {value.lineCount || 0} lines · {value.characterCount || 0} characters</p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <button type="button" disabled={disabled} onClick={() => setEditorMode("preview")} className={`rounded border px-2 py-1 text-[10px] ${editorMode === "preview" ? "border-primary/40 text-primary" : "border-border text-muted-foreground"}`}>Formatted preview</button>
          <button type="button" disabled={disabled} onClick={() => setEditorMode("text")} className={`rounded border px-2 py-1 text-[10px] ${editorMode === "text" ? "border-primary/40 text-primary" : "border-border text-muted-foreground"}`}>Text editor</button>
          <button type="button" disabled={disabled} onClick={() => { setSourceDraft(value?.dataUrl ? new TextDecoder("utf-8").decode(Uint8Array.from(atob(value.dataUrl.split(",")[1] || ""), (character) => character.charCodeAt(0))) : ""); setEditorMode("source"); }} className={`rounded border px-2 py-1 text-[10px] ${editorMode === "source" ? "border-primary/40 text-primary" : "border-border text-muted-foreground"}`}>RTF source</button>
          <button type="button" disabled={disabled || !history.length || editorMode !== "text"} onClick={undoEdit} className="rounded border border-border px-2 py-1 text-[10px] text-foreground disabled:opacity-40">Undo</button>
          <button type="button" disabled={disabled || !future.length || editorMode !== "text"} onClick={redoEdit} className="rounded border border-border px-2 py-1 text-[10px] text-foreground disabled:opacity-40">Redo</button>
          <input value={findText} disabled={editorMode !== "text"} onChange={(event) => setFindText(event.target.value)} placeholder="Find text" aria-label="Find text in RTF" className="min-w-0 flex-1 rounded border border-border bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
          <input value={replaceText} disabled={editorMode !== "text"} onChange={(event) => setReplaceText(event.target.value)} placeholder="Replace with" aria-label="Replace RTF text with" className="min-w-0 flex-1 rounded border border-border bg-gray-950 px-2 py-1 text-[11px] text-gray-200" />
          <button type="button" disabled={disabled || editorMode !== "text" || !findText || !text.includes(findText)} onClick={replaceMatches} className="rounded border border-primary/40 px-2 py-1 text-[10px] text-primary disabled:opacity-40">Replace all</button>
        </div>
        {editorMode === "preview" ? <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-200 bg-white px-6 py-7 text-sm leading-7 text-gray-900" dangerouslySetInnerHTML={{ __html: renderRtfPreview(sourceDraft || decodeRtfSourceDataUrl(value?.dataUrl)) }} /> : editorMode === "text" ? <>
          <textarea value={text} onChange={(event) => void edit(event.target.value)} disabled={disabled} spellCheck={false} aria-label="RTF extracted text editor" className="min-h-56 w-full rounded-lg border border-border bg-gray-950/80 p-3 font-mono text-xs leading-6 text-gray-200" />
          <p className="mt-1 text-[10px] text-muted-foreground">Text editing regenerates a simple RTF document and does not retain the original rich formatting. To preserve and manually adjust formatting codes, use the RTF source editor.</p>
        </> : <>
          <textarea value={sourceDraft} onChange={(event) => setSourceDraft(event.target.value)} disabled={disabled} spellCheck={false} aria-label="RTF source editor" className="min-h-72 w-full rounded-lg border border-border bg-gray-950/80 p-3 font-mono text-xs leading-5 text-gray-200" />
          <div className="mt-2 flex justify-end"><button type="button" disabled={disabled || !sourceDraft.trim()} onClick={() => void applyRtfSource()} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Apply RTF source</button></div>
          <p className="mt-1 text-[10px] text-muted-foreground">This source editor keeps RTF control groups, styles, tables and embedded resource references unless you change or remove them. The source is checked for a valid header and balanced groups before applying.</p>
        </>}
      </div>}
  </section>;
}

export function OdtInputEnvironment({ value, onChange, disabled = false, onError }) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [entries, setEntries] = useState([]);
  const [contentDraft, setContentDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [packageError, setPackageError] = useState("");
  const [viewMode, setViewMode] = useState("preview");
  const loadedDataUrlRef = useRef("");
  const previewBlocks = useMemo(() => buildOdtPreviewBlocks(contentDraft), [contentDraft]);

  useEffect(() => {
    if (!value?.dataUrl || loadedDataUrlRef.current === value.dataUrl) return undefined;
    let active = true;
    (async () => {
      try {
        const match = /^data:[^,]*;base64,([\s\S]+)$/i.exec(value.dataUrl);
        if (!match) throw new Error("ODT attachment data is invalid.");
        const binary = atob(match[1]);
        if (binary.length > MAX_BYTES) throw new Error("ODT file exceeds the 10 MB editor limit.");
        const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
        const packageEntries = await readOdtPackage(bytes);
        const mimeEntry = packageEntries.find((entry) => entry.name === "mimetype");
        const contentEntry = packageEntries.find((entry) => entry.name === "content.xml");
        if (new TextDecoder().decode(mimeEntry?.bytes || new Uint8Array()).trim() !== ODT_MIME || !contentEntry) {
          throw new Error("The stored package is not a valid OpenDocument Text file.");
        }
        const xml = new TextDecoder("utf-8", { fatal: true }).decode(contentEntry.bytes);
        if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error("ODT XML external declarations are not allowed.");
        const parsed = new DOMParser().parseFromString(xml, "application/xml");
        if (parsed.querySelector("parsererror")) throw new Error("ODT content.xml is malformed.");
        if (active) { setEntries(packageEntries); setContentDraft(xml); setEditing(false); loadedDataUrlRef.current = value.dataUrl; }
      } catch (error) {
        if (active) setPackageError(error?.message || "Unable to open stored ODT package.");
      }
    })();
    return () => { active = false; };
  }, [value?.dataUrl]);

  async function load(file) {
    if (!file) return;
    if (!/\\.odt$/i.test(file.name || "")) return onError?.("ODT Environment accepts .odt files only.");
    if (file.size > MAX_BYTES) return onError?.("An ODT file must be 10 MB or smaller.");
    setBusy(true); setPackageError("");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("The selected file is not a valid OpenDocument ZIP package.");
      const packageEntries = await readOdtPackage(bytes);
      const mimeEntry = packageEntries.find((entry) => entry.name === "mimetype");
      const contentEntry = packageEntries.find((entry) => entry.name === "content.xml");
      if (new TextDecoder().decode(mimeEntry?.bytes || new Uint8Array()).trim() !== ODT_MIME || !contentEntry) throw new Error("The selected package is not a valid OpenDocument Text file.");
      const xml = new TextDecoder("utf-8", { fatal: true }).decode(contentEntry.bytes);
      if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) throw new Error("ODT XML external declarations are not allowed.");
      const parsed = new DOMParser().parseFromString(xml, "application/xml");
      if (parsed.querySelector("parsererror")) throw new Error("ODT content.xml is malformed.");
      setEntries(packageEntries);
      setContentDraft(xml);
      setEditing(false);
      setViewMode("preview");
      onChange({ dataUrl: await readBlobAsDataUrl(file), fileName: file.name, mimeType: ODT_MIME, sizeBytes: file.size, textContent: "", previewStatus: "package-loaded" });
      onError?.("");
    } catch (error) {
      setPackageError(error?.message || "Unable to open ODT package.");
      onError?.(error?.message || "Unable to read ODT file.");
    } finally { setBusy(false); }
  }

  async function applyContentXml() {
    if (!entries.length) return;
    setBusy(true); setPackageError("");
    try {
      if (new Blob([contentDraft]).size > MAX_BYTES) throw new Error("Edited ODT content.xml must remain within 10 MB.");
      if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(contentDraft)) throw new Error("ODT XML external declarations are not allowed.");
      const parsed = new DOMParser().parseFromString(contentDraft, "application/xml");
      if (parsed.querySelector("parsererror")) throw new Error("content.xml is not valid XML.");
      const encoder = new TextEncoder();
      const updatedEntries = entries.map((entry) => entry.name === "content.xml" ? { ...entry, bytes: encoder.encode(contentDraft) } : entry);
      const blob = createOdtPackage(updatedEntries);
      if (blob.size > MAX_BYTES) throw new Error("Edited ODT package exceeds the 10 MB limit.");
      const dataUrl = await readBlobAsDataUrl(blob);
      setEntries(updatedEntries);
      onChange({ ...value, dataUrl, mimeType: ODT_MIME, sizeBytes: blob.size, textContent: "", edited: true, previewStatus: "package-edited" });
      setEditing(false);
      setViewMode("preview");
      onError?.("");
    } catch (error) {
      setPackageError(error?.message || "Unable to apply ODT content changes.");
      onError?.(error?.message || "Unable to update ODT file.");
    } finally { setBusy(false); }
  }

  function download() {
    if (!value?.dataUrl) return;
    const anchor = document.createElement("a"); anchor.href = value.dataUrl; anchor.download = value.fileName || "document.odt"; anchor.click();
  }

  return <section className="mt-2 rounded-xl border border-orange-800/70 bg-orange-950/10 p-3" aria-label="ODT input environment">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-orange-200">ODT Input Environment</h3><p className="text-[11px] text-muted-foreground">OpenDocument package editor · keeps other package resources intact · maximum 10 MB</p></div>
      <div className="flex gap-1.5"><button type="button" disabled={disabled || busy} onClick={() => inputRef.current?.click()} className="rounded-lg border border-orange-700 px-3 py-1.5 text-xs text-orange-200">{value ? "Replace ODT" : "Upload ODT"}</button>{value && <button type="button" disabled={disabled || busy} onClick={download} className="rounded-lg border border-border px-2 py-1.5 text-xs text-foreground">Download</button>}{value && <button type="button" disabled={disabled || busy} onClick={() => { setEntries([]); setContentDraft(""); onChange(null); }} className="rounded-lg px-2 py-1.5 text-xs text-muted-foreground">Remove</button>}</div>
    </div>
    <input ref={inputRef} type="file" accept=".odt,application/vnd.oasis.opendocument.text" className="hidden" disabled={disabled || busy} onChange={(event) => { void load(event.target.files?.[0]); event.target.value = ""; }} />
    {!value ? <button type="button" disabled={disabled || busy} onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragActive(true); }} onDragLeave={() => setDragActive(false)} onDrop={(event) => { event.preventDefault(); setDragActive(false); void load(event.dataTransfer.files?.[0]); }} className={`mt-3 flex min-h-20 w-full items-center justify-center rounded-lg border border-dashed text-xs ${dragActive ? "border-orange-400 bg-orange-900/30" : "border-border text-muted-foreground"}`}>{busy ? "Opening ODT package…" : "Drop an ODT file here or browse"}</button> :
      <div className="mt-3 rounded-lg border border-border bg-gray-950/60 p-3">
        <p className="text-xs font-medium text-gray-200">{value.fileName}</p>
        <p className="mt-1 text-[10px] text-muted-foreground">{(value.sizeBytes / 1024).toFixed(1)} KB · {entries.length} package entries · content.xml {editing ? "editing" : "ready"}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={disabled || busy || !entries.length} onClick={() => { setViewMode("preview"); setEditing(false); }} className={`rounded-lg border px-3 py-1.5 text-xs ${viewMode === "preview" ? "border-orange-600 bg-orange-950/50 text-orange-100" : "border-border text-foreground"}`}>Document preview</button>
          <button type="button" disabled={disabled || busy || !entries.length} onClick={() => { setViewMode("xml"); setEditing(true); }} className={`rounded-lg border px-3 py-1.5 text-xs ${viewMode === "xml" ? "border-orange-600 bg-orange-950/50 text-orange-100" : "border-border text-foreground"}`}>Edit content.xml</button>
          {viewMode === "xml" && <button type="button" disabled={disabled || busy || !entries.length} onClick={() => void applyContentXml()} className="rounded-lg bg-orange-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">{busy ? "Building ODT…" : "Apply XML changes"}</button>}
        </div>
        {viewMode === "xml" ? <textarea value={contentDraft} onChange={(event) => setContentDraft(event.target.value)} disabled={disabled || busy} spellCheck={false} aria-label="ODT content XML editor" className="mt-3 min-h-[55vh] w-full rounded-lg border border-border bg-gray-950 p-3 font-mono text-[11px] leading-5 text-gray-200" /> :
          <article className="mt-3 max-h-[60vh] overflow-auto rounded-lg border border-gray-200 bg-white px-6 py-7 text-gray-900 sm:px-10">
            {previewBlocks.length ? previewBlocks.map((block, index) => {
              const level = Math.min(6, Math.max(1, block.level || 1));
              const headingClass = level <= 1 ? "mb-4 mt-5 text-2xl font-bold" : level <= 2 ? "mb-3 mt-4 text-xl font-semibold" : "mb-2 mt-3 text-lg font-semibold";
              return block.type === "h" ? <h3 key={index} className={headingClass}>{block.text}</h3> : <p key={index} className="mb-3 whitespace-pre-wrap text-sm leading-7">{block.text}</p>;
            }) : <p className="text-sm text-muted-foreground">No readable paragraphs were found. You can inspect or edit the original content.xml.</p>}
          </article>}
        <p className="mt-2 text-[11px] leading-5 text-orange-100/80">Document preview displays extracted paragraphs and headings. XML editing changes only content.xml; images, styles, fonts, metadata and other package entries are carried forward unchanged. ZIP compression is normalized when rebuilding the package.</p>
        {packageError && <p role="alert" className="mt-2 text-xs text-red-300">{packageError}</p>}
      </div>}
  </section>;
}
