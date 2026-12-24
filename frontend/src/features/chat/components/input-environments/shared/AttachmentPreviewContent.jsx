import React, { useEffect, useMemo, useState } from "react";
import SpreadsheetPreview from "./SpreadsheetPreview.jsx";
import PresentationPreview from "./PresentationPreview.jsx";
import SourceCodeInputEnvironment from "./SourceCodeInputEnvironment.jsx";
import StructuredDataInputEnvironment from "./StructuredDataInputEnvironment.jsx";
import CsvInputEnvironment from "./CsvInputEnvironment.jsx";
import { RtfInputEnvironment, OdtInputEnvironment } from "../documents/RichDocumentInputEnvironments.jsx";
import EpubInputEnvironment from "./EpubInputEnvironment.jsx";
import ArchiveInputEnvironment from "./ArchiveInputEnvironment.jsx";
import { detectArchiveSignature } from "./archiveParser.js";
import PstInputEnvironment from "./PstInputEnvironment.jsx";
import WordDocumentInputEnvironment from "./WordDocumentInputEnvironment.jsx";
import MsgInputEnvironment from "./MsgInputEnvironment.jsx";
import CalendarContactAttachmentPreview from "./CalendarContactAttachmentPreview.jsx";
import ImageInputEnvironment from "./ImageInputEnvironment.jsx";
import AudioInputEnvironment from "./AudioInputEnvironment.jsx";
import VideoInputEnvironment from "./VideoInputEnvironment.jsx";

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
  return <div className="mx-auto w-full max-w-xl min-w-0 rounded-xl border border-gray-700 bg-gray-900/70 p-4 text-sm sm:p-5">
    <p className="font-semibold text-gray-100">{item.fileName || "Attachment"}</p>
    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-400">
      <dt>File type</dt><dd className="break-all text-gray-300">{item.mimeType || "Unknown"}</dd>
      <dt>File size</dt><dd className="text-gray-300">{Number.isFinite(item.sizeBytes) ? `${(item.sizeBytes / 1024).toFixed(1)} KB` : "Unknown"}</dd>
    </dl>
    <p className="mt-4 text-xs leading-5 text-gray-400">{note}</p>
  </div>;
}

function CompatibilityPreview({ item, format, limitation }) {
  return <section className="mx-auto w-full max-w-2xl min-w-0 rounded-xl border border-amber-800/60 bg-gray-950 p-4 text-gray-100 sm:p-5">
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="rounded-lg bg-amber-950/60 px-3 py-2 text-lg text-amber-300">!</span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold">{format} preview compatibility</h3>
        <p className="mt-2 text-xs leading-6 text-gray-300">{limitation}</p>
      </div>
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-gray-800 bg-gray-900/60 p-3 text-xs">
      <dt className="text-gray-500">File</dt><dd className="break-all text-gray-200">{item?.fileName || "Attachment"}</dd>
      <dt className="text-gray-500">MIME type</dt><dd className="break-all text-gray-200">{item?.mimeType || "Unknown"}</dd>
      <dt className="text-gray-500">Size</dt><dd className="text-gray-200">{Number.isFinite(item?.sizeBytes) ? (item.sizeBytes / 1024).toFixed(1) + " KB" : "Unknown"}</dd>
    </dl>
    {item?.dataUrl && <a href={item.dataUrl} download={item.fileName || "attachment"} className="mt-4 inline-flex rounded-lg border border-emerald-700 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-950/50">Download original file</a>}
  </section>;
}


function Rar7zCompatibilityPreview({ item, format }) {
  const detected = useMemo(() => {
    try {
      const payload = String(item?.dataUrl || "").split(",", 2)[1] || "";
      if (!payload) return "unavailable";
      const sample = atob(payload.slice(0, 24));
      const bytes = Uint8Array.from(sample, (character) => character.charCodeAt(0));
      return detectArchiveSignature(bytes, format);
    } catch {
      return "unavailable";
    }
  }, [item?.dataUrl, format]);
  const label = detected === "unknown" ? "Signature not recognized" :
    detected === "unavailable" ? "Signature unavailable" :
    detected === "RAR4" || detected === "RAR5" ? detected + " signature verified" : "7Z signature verified";
  return <section className="mx-auto w-full max-w-2xl min-w-0 rounded-xl border border-amber-800/60 bg-gray-950 p-4 text-gray-100 sm:p-5">
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="rounded-lg bg-amber-950/60 px-3 py-2 text-lg text-amber-300">!</span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold">{format === "rar" ? "RAR archive" : "7-Zip archive"} compatibility preview</h3>
        <p className="mt-2 text-xs leading-6 text-gray-300">Archive signature check: {label}. Full extraction and inline browsing are not enabled yet. Encrypted archives and archive entries are not inspected.</p>
      </div>
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-gray-800 bg-gray-900/60 p-3 text-xs">
      <dt className="text-gray-500">File</dt><dd className="break-all text-gray-200">{item?.fileName || "Attachment"}</dd>
      <dt className="text-gray-500">Format signature</dt><dd className="text-gray-200">{label}</dd>
      <dt className="text-gray-500">Size</dt><dd className="text-gray-200">{Number.isFinite(item?.sizeBytes) ? (item.sizeBytes / 1024).toFixed(1) + " KB" : "Unknown"}</dd>
    </dl>
    {item?.dataUrl && <a href={item.dataUrl} download={item.fileName || "archive"} className="mt-4 inline-flex rounded-lg border border-emerald-700 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-950/50">Download original archive</a>}
  </section>;
}

function PdfInputEnvironment({ item }) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    setPage(1);
    setZoom(100);
  }, [item?.fileName, item?.dataUrl]);

  const pdfUrl = useMemo(() => {
    if (!item?.dataUrl) return "";
    return `${item.dataUrl}#page=${page}&zoom=${zoom}`;
  }, [item?.dataUrl, page, zoom]);

  const changePage = (value) => {
    const nextPage = Number.parseInt(value, 10);
    if (Number.isFinite(nextPage) && nextPage >= 1) setPage(nextPage);
  };

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-gray-700 bg-gray-950">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-2.5 sm:p-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-gray-100">{item.fileName || "PDF document"}</p>
          <p className="mt-1 text-[11px] text-gray-400">PDF preview · Native browser PDF viewer</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-gray-700 p-1" aria-label="PDF page navigation">
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1} aria-label="Previous PDF page"
              className="rounded px-2 py-1 text-xs text-gray-200 hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40">←</button>
            <label className="flex items-center gap-1 text-[11px] text-gray-400">
              Page
              <input type="number" min="1" step="1" value={page} onChange={(event) => changePage(event.target.value)}
                aria-label="PDF page number" className="w-14 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-center text-xs text-gray-100" />
            </label>
            <button type="button" onClick={() => setPage((current) => current + 1)}
              aria-label="Next PDF page" className="rounded px-2 py-1 text-xs text-gray-200 hover:bg-gray-800">→</button>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-gray-700 p-1" aria-label="PDF zoom controls">
            <button type="button" onClick={() => setZoom((current) => Math.max(50, current - 10))}
              disabled={zoom <= 50} aria-label="Zoom out PDF"
              className="rounded px-2 py-1 text-xs text-gray-200 hover:bg-gray-800 disabled:opacity-40">−</button>
            <span className="min-w-12 text-center text-[11px] tabular-nums text-gray-300">{zoom}%</span>
            <button type="button" onClick={() => setZoom((current) => Math.min(200, current + 10))}
              disabled={zoom >= 200} aria-label="Zoom in PDF"
              className="rounded px-2 py-1 text-xs text-gray-200 hover:bg-gray-800 disabled:opacity-40">+</button>
            <button type="button" onClick={() => { setPage(1); setZoom(100); }}
              className="rounded px-2 py-1 text-[11px] text-emerald-300 hover:bg-gray-800">Reset</button>
          </div>
        </div>
      </div>
      {pdfUrl ? (
        <iframe key={pdfUrl} title={item.fileName || "PDF preview"} src={pdfUrl}
          className="h-[min(72vh,52rem)] min-h-[22rem] w-full bg-white" />
      ) : (
        <div className="p-6"><FileDetails item={item} note="PDF preview cannot open because the file data is unavailable." /></div>
      )}
      <p className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
        Page and zoom controls use the browser's built-in PDF viewer. Available controls may vary by browser.
      </p>
    </section>
  );
}

function decodeMimeHeader(value) {
  return String(value || "").replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_, charset, encoding, payload) => {
    try {
      const bytes = encoding.toLowerCase() === "b"
        ? Uint8Array.from(atob(payload), (character) => character.charCodeAt(0))
        : Uint8Array.from(payload.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))), (character) => character.charCodeAt(0));
      return new TextDecoder(charset, { fatal: false }).decode(bytes);
    } catch { return payload; }
  });
}

function parseMimeHeaders(source) {
  const headers = {};
  const unfolded = String(source || "").replace(/\r?\n[ \t]+/g, " ");
  for (const line of unfolded.split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim().toLowerCase();
    headers[key] = headers[key] ? headers[key] + ", " + line.slice(separator + 1).trim() : line.slice(separator + 1).trim();
  }
  return headers;
}

function splitMimeParameters(value) {
  const parts = String(value || "").split(";");
  const parameters = {};
  for (const part of parts.slice(1)) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    parameters[part.slice(0, separator).trim().toLowerCase()] = part.slice(separator + 1).trim().replace(/^"|"$/g, "");
  }
  return parameters;
}

function decodeQuotedPrintable(source) {
  return String(source || "").replace(/=(?:\r?\n)|=([0-9a-f]{2})/gi, (match, hex) =>
    hex ? String.fromCharCode(parseInt(hex, 16)) : "");
}

function decodeMimeText(source, transferEncoding, charset) {
  let bytes;
  const encoding = String(transferEncoding || "").toLowerCase();
  try {
    if (encoding === "base64") {
      const binary = atob(String(source || "").replace(/\s/g, ""));
      bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    } else if (encoding === "quoted-printable") {
      const binary = decodeQuotedPrintable(source);
      bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    } else {
      bytes = new TextEncoder().encode(String(source || ""));
    }
    return new TextDecoder(charset || "utf-8", { fatal: false }).decode(bytes);
  } catch { return String(source || ""); }
}

function decodeMimeBytes(source, transferEncoding) {
  const encoding = String(transferEncoding || "").toLowerCase();
  if (encoding === "base64") {
    const binary = atob(String(source || "").replace(/\s/g, ""));
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }
  if (encoding === "quoted-printable") {
    const binary = decodeQuotedPrintable(source);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }
  return Uint8Array.from(String(source || ""), (character) => character.charCodeAt(0) & 255);
}

function parseMimeEntity(raw, depth = 0) {
  if (depth > 12) return { bodies: [], attachments: [] };
  const source = String(raw || "").replace(/^\uFEFF/, "");
  const separator = source.search(/\r?\n\r?\n/);
  const headerText = separator >= 0 ? source.slice(0, separator) : "";
  const body = separator >= 0 ? source.slice(separator).replace(/^\r?\n\r?\n/, "") : source;
  const headers = parseMimeHeaders(headerText);
  const contentType = headers["content-type"] || "text/plain";
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  const parameters = splitMimeParameters(contentType);
  const disposition = headers["content-disposition"] || "";
  const dispositionParameters = splitMimeParameters(disposition);
  const fileName = decodeMimeHeader(dispositionParameters.filename || parameters.name || "");
  const transferEncoding = headers["content-transfer-encoding"] || "";
  const isAttachment = /^attachment\b/i.test(disposition) || Boolean(fileName);
  const isInlineResource = /^inline\b/i.test(disposition)
    || Boolean(headers["content-id"] || headers["content-location"]);

  if (mediaType.startsWith("multipart/")) {
    const boundary = parameters.boundary;
    if (!boundary) return { bodies: [], attachments: [] };
    const escapedBoundary = boundary.split("").map((character) => /[.*+?^$()|[\]\\]/.test(character) ? "\\" + character : character).join("");
    const chunks = body.split(new RegExp("(?:^|\\r?\\n)--" + escapedBoundary + "(?:--)?[ \\t]*(?:\\r?\\n|$)"));
    const results = chunks.slice(1).filter((chunk) => chunk.trim() && !/^--/.test(chunk.trim())).map((chunk) => parseMimeEntity(chunk, depth + 1));
    return { bodies: results.flatMap((result) => result.bodies), attachments: results.flatMap((result) => result.attachments) };
  }

  if (isAttachment || isInlineResource || (!mediaType.startsWith("text/") && mediaType !== "message/rfc822")) {
    const bytes = decodeMimeBytes(body, transferEncoding);
    const blob = new Blob([bytes], { type: mediaType || "application/octet-stream" });
    const byteString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
    return {
      bodies: [],
      attachments: [{
        fileName: fileName || ("attachment-" + (depth + 1)),
        mimeType: mediaType || "application/octet-stream",
        contentId: String(headers["content-id"] || "").trim().replace(/^<|>$/g, ""),
        contentLocation: String(headers["content-location"] || "").trim(),
        contentDisposition: disposition,
        sizeBytes: blob.size,
        dataUrl: "data:" + (mediaType || "application/octet-stream") + ";base64," + btoa(byteString),
      }],
    };
  }

  return { bodies: [{ type: mediaType, content: decodeMimeText(body, transferEncoding, parameters.charset || "utf-8") }], attachments: [] };
}

function parseEmlMessage(source) {
  const separator = String(source || "").search(/\r?\n\r?\n/);
  const headers = parseMimeHeaders(separator >= 0 ? source.slice(0, separator) : source);
  const parsed = parseMimeEntity(source);
  const plain = parsed.bodies.find((part) => part.type === "text/plain");
  const html = parsed.bodies.find((part) => part.type === "text/html");
  return {
    headers,
    subject: decodeMimeHeader(headers.subject || "(No subject)"),
    from: decodeMimeHeader(headers.from || "Unknown sender"),
    to: decodeMimeHeader(headers.to || "Unknown recipient"),
    date: headers.date || "Unknown date",
    plainBody: plain ? plain.content : "",
    htmlBody: html ? html.content : "",
    attachments: parsed.attachments,
  };
}

function EmailInputEnvironment({ source }) {
  const parsed = useMemo(() => parseEmlMessage(source), [source]);
  const [bodyMode, setBodyMode] = useState("plain");
  const [showHeaders, setShowHeaders] = useState(false);
  const hasPlain = Boolean(parsed.plainBody.trim());
  const hasHtml = Boolean(parsed.htmlBody.trim());

  useEffect(() => {
    setBodyMode(hasPlain ? "plain" : "html");
    setShowHeaders(false);
  }, [source, hasPlain]);

  return (
    <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
      <header className="space-y-2 border-b border-gray-800 bg-gray-900 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">Email message preview</p>
        <h3 className="break-words text-base font-semibold">{parsed.subject}</h3>
        <dl className="grid gap-2 text-xs sm:grid-cols-[5rem_1fr]">
          <dt className="text-gray-500">From</dt><dd className="break-words">{parsed.from}</dd>
          <dt className="text-gray-500">To</dt><dd className="break-words">{parsed.to}</dd>
          <dt className="text-gray-500">Date</dt><dd className="break-words">{parsed.date}</dd>
        </dl>
        <button type="button" onClick={() => setShowHeaders((value) => !value)} className="rounded-lg border border-gray-700 px-3 py-1.5 text-[11px] text-gray-300 hover:bg-gray-800">
          {showHeaders ? "Hide raw headers" : "Show raw headers"}
        </button>
        {showHeaders && <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-950 p-3 text-[10px] text-gray-400">{Object.entries(parsed.headers).map(([key, value]) => key + ": " + value).join("\n")}</pre>}
      </header>
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 p-3">
        <button type="button" onClick={() => setBodyMode("plain")} disabled={!hasPlain} className={"rounded-lg px-3 py-1.5 text-xs " + (bodyMode === "plain" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800") + " disabled:opacity-40"}>Plain text</button>
        <button type="button" onClick={() => setBodyMode("html")} disabled={!hasHtml} className={"rounded-lg px-3 py-1.5 text-xs " + (bodyMode === "html" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800") + " disabled:opacity-40"}>HTML body</button>
      </div>
      <div className="min-h-40 p-4">
        {bodyMode === "html" && hasHtml ? (
          <iframe title={parsed.subject + " HTML email body"} srcDoc={parsed.htmlBody} sandbox="" referrerPolicy="no-referrer" className="h-[55vh] w-full rounded-lg bg-white" />
        ) : hasPlain ? (
          <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-200">{parsed.plainBody}</pre>
        ) : hasHtml ? (
          <iframe title={parsed.subject + " HTML email body"} srcDoc={parsed.htmlBody} sandbox="" referrerPolicy="no-referrer" className="h-[55vh] w-full rounded-lg bg-white" />
        ) : <p className="text-xs text-gray-400">No readable email body was found in this message.</p>}
      </div>
      <section className="border-t border-gray-800 p-4">
        <div className="mb-3 flex items-center justify-between gap-2"><h4 className="text-xs font-semibold text-gray-200">Attachments</h4><span className="text-[10px] text-gray-500">{parsed.attachments.length} file(s)</span></div>
        {parsed.attachments.length ? (
          <ul className="space-y-2">{parsed.attachments.map((attachment, index) => (
            <li key={attachment.fileName + "-" + index} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-800 bg-gray-900/60 p-3">
              <div className="min-w-0"><p className="break-all text-xs font-medium">{attachment.fileName}</p><p className="mt-1 text-[10px] text-gray-500">{attachment.mimeType} · {(attachment.sizeBytes / 1024).toFixed(1)} KB</p>
                {attachment.mimeType.startsWith("image/") && <img src={attachment.dataUrl} alt={attachment.fileName} className="mt-2 max-h-36 max-w-full rounded object-contain" />}
              </div>
              <a href={attachment.dataUrl} download={attachment.fileName} className="shrink-0 rounded-lg border border-emerald-800 px-3 py-1.5 text-[11px] text-emerald-300 hover:bg-emerald-950">Download</a>
            </li>
          ))}</ul>
        ) : <p className="text-xs text-gray-500">No MIME attachments were found.</p>}
      </section>
    </section>
  );
}


function splitMboxMessages(source) {
  const text = String(source || "").replace(/^\uFEFF/, "");
  const pattern = /^From [^\r\n]*\r?\n/gm;
  const starts = [];
  let match;
  while ((match = pattern.exec(text)) !== null) starts.push({ start: match.index, bodyStart: pattern.lastIndex });
  if (!starts.length) return /^(From|Subject|Date|Message-ID):/im.test(text) ? [text] : [];
  return starts.map((entry, index) => text.slice(entry.bodyStart, starts[index + 1]?.start ?? text.length).replace(/\s+$/, "")).filter((entry) => entry.trim());
}

function MboxInputEnvironment({ source, fileName }) {
  const messages = useMemo(() => splitMboxMessages(source).map((raw, index) => ({ id: index + 1, parsed: parseEmlMessage(raw) })), [source]);
  const [selectedId, setSelectedId] = useState(1);
  const [mode, setMode] = useState("plain");
  useEffect(() => { setSelectedId(1); setMode("plain"); }, [source]);
  const selected = messages.find((entry) => entry.id === selectedId) || messages[0];
  if (!messages.length) return <FileDetails item={{ fileName, mimeType: "application/mbox" }} note="No valid mbox message separators were detected. The original mailbox remains available to download." />;
  const message = selected.parsed;
  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="border-b border-gray-800 bg-gray-900 p-3"><p className="text-sm font-semibold">{fileName || "MBOX mailbox"}</p><p className="mt-1 text-[10px] text-gray-400">{messages.length} message(s) · read-only preview</p></header>
    <div className="grid min-h-[420px] md:grid-cols-[minmax(190px,0.85fr)_minmax(0,2fr)]">
      <aside className="max-h-[55vh] overflow-auto border-b border-gray-800 p-2 md:border-b-0 md:border-r">
        {messages.map((entry) => <button key={entry.id} type="button" onClick={() => setSelectedId(entry.id)} className={"mb-1 block w-full rounded-lg p-3 text-left " + (selectedId === entry.id ? "bg-emerald-900/50" : "hover:bg-gray-800")}>
          <p className="truncate text-xs font-semibold">{entry.parsed.subject}</p><p className="mt-1 truncate text-[10px] text-gray-400">{entry.parsed.from}</p><p className="mt-1 text-[10px] text-gray-500">{entry.parsed.date}</p>
        </button>)}
      </aside>
      <main className="min-w-0 p-4">
        <h3 className="break-words text-base font-semibold">{message.subject}</h3>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-[3.5rem_1fr]"><dt className="text-gray-500">From</dt><dd className="break-words">{message.from}</dd><dt className="text-gray-500">To</dt><dd className="break-words">{message.to}</dd><dt className="text-gray-500">Date</dt><dd className="break-words">{message.date}</dd></dl>
        <div className="mt-4 flex gap-2 border-b border-gray-800 pb-2">
          <button type="button" onClick={() => setMode("plain")} disabled={!message.plainBody} className={"rounded-lg px-3 py-1.5 text-xs disabled:opacity-40 " + (mode === "plain" ? "bg-emerald-800" : "hover:bg-gray-800")}>Plain text</button>
          <button type="button" onClick={() => setMode("html")} disabled={!message.htmlBody} className={"rounded-lg px-3 py-1.5 text-xs disabled:opacity-40 " + (mode === "html" ? "bg-emerald-800" : "hover:bg-gray-800")}>HTML body</button>
        </div>
        {mode === "html" && message.htmlBody ? <iframe title={message.subject + " email body"} srcDoc={message.htmlBody} sandbox="" referrerPolicy="no-referrer" className="mt-3 h-[48vh] w-full rounded-lg bg-white" /> : <pre className="mt-3 max-h-[48vh] overflow-auto whitespace-pre-wrap break-words text-sm leading-6 text-gray-200">{message.plainBody || "No readable message body."}</pre>}
        <div className="mt-4 border-t border-gray-800 pt-3"><p className="text-xs font-semibold">Attachments: {message.attachments.length}</p>
          {message.attachments.map((attachment, index) => <div key={attachment.fileName + index} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-900 p-2"><span className="break-all text-xs">{attachment.fileName} · {(attachment.sizeBytes / 1024).toFixed(1)} KB</span><a href={attachment.dataUrl} download={attachment.fileName} className="text-xs text-emerald-300">Download</a></div>)}
        </div>
      </main>
    </div>
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Mailbox messages are parsed locally in the browser; preview is read-only.</footer>
  </section>;
}


function normalizeMhtmlLocation(value) {
  try {
    return decodeURIComponent(new URL(String(value || ""), "https://mhtml.local/").pathname).replace(/^\/+/, "").toLowerCase();
  } catch {
    return String(value || "").split(/[?#]/)[0].replace(/^\/+/, "").toLowerCase();
  }
}

function MhtmlInputEnvironment({ source, fileName }) {
  const parsed = useMemo(() => {
    const result = parseMimeEntity(source);
    const html = result.bodies.find((part) => part.type === "text/html");
    const plain = result.bodies.find((part) => part.type === "text/plain");
    return { html: html?.content || "", plain: plain?.content || "", resources: result.attachments || [] };
  }, [source]);
  const [mode, setMode] = useState("preview");
  const [previewHtml, setPreviewHtml] = useState("");
  const content = parsed.html || parsed.plain;
  const resourceMap = useMemo(() => {
    const byCid = new Map();
    const byLocation = new Map();
    for (const resource of parsed.resources) {
      const cid = String(resource.contentId || "").replace(/^cid:/i, "").replace(/^<|>$/g, "").trim().toLowerCase();
      if (cid && !byCid.has(cid)) byCid.set(cid, resource);
      const location = normalizeMhtmlLocation(resource.contentLocation);
      if (location && !byLocation.has(location)) byLocation.set(location, resource);
    }
    return { byCid, byLocation };
  }, [parsed.resources]);

  useEffect(() => {
    let active = true;
    setPreviewHtml("");
    if (!parsed.html) return () => { active = false; };
    const document = new DOMParser().parseFromString(parsed.html, "text/html");
    document.querySelectorAll("script, iframe, object, embed, form, base, video, audio").forEach((node) => node.remove());
    const findResource = (rawValue) => {
      const value = String(rawValue || "").trim();
      if (!value || /^(?:data:|blob:|https?:|mailto:|tel:|#|javascript:)/i.test(value)) return null;
      if (/^cid:/i.test(value)) {
        const cid = value.slice(4).replace(/^<|>$/g, "").trim().toLowerCase();
        return resourceMap.byCid.get(cid) || null;
      }
      const normalized = normalizeMhtmlLocation(value);
      return resourceMap.byLocation.get(normalized)
        || Array.from(resourceMap.byLocation.entries()).find(([location]) => location.endsWith("/" + normalized))?.[1]
        || null;
    };
    for (const node of Array.from(document.querySelectorAll("[src], [href], [poster], [background]"))) {
      for (const attribute of ["src", "href", "poster", "background"]) {
        if (!node.hasAttribute(attribute)) continue;
        const original = node.getAttribute(attribute);
        const resource = findResource(original);
        if (resource?.dataUrl) node.setAttribute(attribute, resource.dataUrl);
        else if (/^(?:cid:|https?:|file:)/i.test(String(original || "").trim())) node.removeAttribute(attribute);
      }
    }
    const rewriteCssUrls = (css) => String(css || "").replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (match, quote, rawUrl) => {
      const resource = findResource(rawUrl);
      return resource?.dataUrl ? "url('" + resource.dataUrl + "')" : "none";
    });
    document.querySelectorAll("style").forEach((style) => { style.textContent = rewriteCssUrls(style.textContent); });
    document.querySelectorAll("[style]").forEach((node) => { node.setAttribute("style", rewriteCssUrls(node.getAttribute("style"))); });
    document.querySelectorAll("*").forEach((node) => Array.from(node.attributes).forEach((attribute) => {
      if (/^on/i.test(attribute.name) || /^\s*javascript:/i.test(attribute.value)) node.removeAttribute(attribute.name);
    }));
    if (active) setPreviewHtml("<!doctype html>" + document.documentElement.outerHTML);
    return () => { active = false; };
  }, [parsed.html, resourceMap]);

  return (
    <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 bg-gray-900 p-3">
        <div><p className="text-xs font-semibold">{fileName || "MHTML document"}</p><p className="mt-1 text-[10px] text-gray-500">MHTML / MIME web archive</p></div>
        <div className="flex gap-1">
          <button type="button" onClick={() => setMode("preview")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "preview" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Preview</button>
          <button type="button" onClick={() => setMode("source")} className={"rounded-lg px-3 py-1.5 text-xs " + (mode === "source" ? "bg-emerald-800 text-white" : "text-gray-300 hover:bg-gray-800")}>Source</button>
        </div>
      </header>
      {!content ? <div className="p-5 text-xs text-gray-400">No readable HTML or text part was found in this MHTML file.</div> : mode === "source" ? (
        <pre className="max-h-[72vh] overflow-auto whitespace-pre-wrap break-words p-4 text-xs text-gray-200">{content}</pre>
      ) : parsed.html ? (
        previewHtml ? <iframe title={fileName || "MHTML preview"} srcDoc={previewHtml} sandbox="" referrerPolicy="no-referrer" className="h-[min(72vh,52rem)] min-h-[22rem] w-full bg-white" /> : <p role="status" className="p-6 text-center text-xs text-gray-400">Preparing embedded resources…</p>
      ) : <pre className="max-h-[72vh] overflow-auto whitespace-pre-wrap break-words p-4 text-sm text-gray-200">{parsed.plain}</pre>}
      <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">
        {parsed.resources.length} embedded resource(s) · {resourceMap.byCid.size} Content-ID and {resourceMap.byLocation.size} Content-Location mappings · external resources disabled.
      </footer>
    </section>
  );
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
    </div> : <iframe title={item.fileName || "HTML live preview"} srcDoc={draft} sandbox="" referrerPolicy="no-referrer" className="h-[min(72vh,52rem)] min-h-[22rem] w-full bg-white" />}
  </div>;
}

export default function AttachmentPreviewContent({ item, onReplace }) {
  const name = String(item?.fileName || "").toLowerCase();
  const mime = String(item?.mimeType || "").toLowerCase();
  const decoded = useMemo(() => item?.textContent || (item?.dataUrl && (
    mime.startsWith("text/") || /\.(eml|mbox|mbx|mhtml|mht|csv|ics|vcf|json|xml|ya?ml|sql|tex|md|mdx|txt|log|js|jsx|ts|tsx|py|java|c|cpp|cs|go|rs|php|rb|css|scss|sh|ps1|toml|ini|prisma|graphql|html|xhtml|csv)$/i.test(name)
  ) ? decodeDataUrl(item.dataUrl) : ""), [item, mime, name]);
  const codeLike = /\.(js|jsx|mjs|cjs|ts|tsx|py|java|c|h|cpp|hpp|cs|go|rs|php|rb|css|scss|vue|svelte|sh|bash|ps1|bat|sql|tex|prisma|graphql|json|xml|ya?ml|toml|ini|md|mdx|txt|log)$/i.test(name);
  const structuredPreview = useMemo(() => {
    const extension = name.endsWith(".json") ? "json" : name.endsWith(".xml") ? "xml" : "";
    return extension && decoded ? formatStructuredPreview(decoded, extension) : null;
  }, [name, decoded]);

  if (structuredPreview) {
    return <StructuredDataInputEnvironment item={item} source={decoded} onReplace={onReplace} />;
  }
  if (decoded && codeLike) {
    return <SourceCodeInputEnvironment item={item} source={decoded} onReplace={onReplace} />;
  }
  if (/\.csv$/i.test(name) && decoded) {
    return <CsvInputEnvironment item={item} source={decoded} onReplace={onReplace} />;
  }
  if (/\.doc$/i.test(name) || mime === "application/msword") {
    return <CompatibilityPreview item={item} format="Legacy Word (.doc)" limitation="This is the older binary Microsoft Word format. The current in-browser document parser supports DOCX, not legacy DOC. The original file is preserved for download; convert it to DOCX to use the document text preview." />;
  }
  if ((/\.docx$/i.test(name) || mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") && item.dataUrl) {
    return <WordDocumentInputEnvironment item={item} />;
  }
  if (/\.rtf$/i.test(name) && item.dataUrl) {
    return <RtfInputEnvironment value={item} onChange={onReplace} />;
  }
  if (/\.odt$/i.test(name) && item.dataUrl) {
    return <OdtInputEnvironment value={item} onChange={onReplace} />;
  }
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return <PdfInputEnvironment item={item} />;
  }
  if ((mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(name)) && item.dataUrl) return <ImageInputEnvironment item={item} />;
  if ((mime.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|weba)$/i.test(name)) && item.dataUrl) return <AudioInputEnvironment item={item} />;
  if ((mime.startsWith("video/") || /\.(mp4|webm|mov|m4v|avi|mkv|mpg|mpeg|3gp|ogv)$/i.test(name)) && item.dataUrl) return <VideoInputEnvironment item={item} />;
  if ((mime === "text/html" || mime === "application/xhtml+xml" || /\.(html?|xhtml)$/i.test(name)) && (decoded || item.dataUrl)) {
    return <HtmlDocumentEnvironment item={item} source={decoded || decodeDataUrl(item.dataUrl)} onReplace={onReplace} />;
  }
  if (/\.eml$/i.test(name) && decoded) {
    return <EmailInputEnvironment source={decoded} />;
  }
  if (/\.(ics|vcf)$/i.test(name) && decoded) {
    return <CalendarContactAttachmentPreview fileName={item.fileName} source={decoded} />;
  }
  if (/\.(mhtml|mht)$/i.test(name) && decoded) {
    return <MhtmlInputEnvironment source={decoded} fileName={item.fileName} />;
  }
  if (/\.epub$/i.test(name)) return <EpubInputEnvironment item={item} />;
  if (/\.(xlsx|ods)$/i.test(name)) return <SpreadsheetPreview item={item} onReplace={onReplace} />;
  if (/\.pptx$/i.test(name)) return <PresentationPreview item={item} />;
  if (/\.(mbox|mbx)$/i.test(name) && decoded) return <MboxInputEnvironment source={decoded} fileName={item.fileName} />;
  if (/\.pst$/i.test(name) && item.dataUrl) return <PstInputEnvironment item={item} />;
  if (/\.msg$/i.test(name) && item.dataUrl) return <MsgInputEnvironment item={item} />;
  if (/\.rar$/i.test(name)) return <Rar7zCompatibilityPreview item={item} format="rar" />;
  if (/\.7z$/i.test(name)) return <Rar7zCompatibilityPreview item={item} format="7z" />;
  if (/\.(zip|tar|tgz|tar\.gz|gz)$/i.test(name)) return <ArchiveInputEnvironment item={item} />;
  if (decoded) return <pre className="max-h-[72vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-950 p-3 font-mono text-xs text-gray-200 sm:p-4">{decoded}</pre>;
  return <FileDetails item={item} note="A dedicated content preview is not available for this format yet. You can still download or share the original attachment." />;
}
