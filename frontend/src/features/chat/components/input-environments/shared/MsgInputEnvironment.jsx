import React, { useEffect, useMemo, useState } from "react";
import { MsgReader } from "@kenjiuno/msgreader-web-ng";
import { decompressRTF } from "@kenjiuno/decompressrtf";
import { decodeRtf } from "../documents/RichDocumentInputEnvironments.jsx";
import SpreadsheetPreview from "./SpreadsheetPreview.jsx";
import PresentationPreview from "./PresentationPreview.jsx";
import ArchiveInputEnvironment from "./ArchiveInputEnvironment.jsx";
import CsvInputEnvironment from "./CsvInputEnvironment.jsx";
import { extractDocxText } from "../../../../../utils/docxTextExtractor.js";
import { extractOdtTextFromBytes } from "../documents/RichDocumentInputEnvironments.jsx";
import CalendarContactAttachmentPreview from "./CalendarContactAttachmentPreview.jsx";


const MAX_MSG_BYTES = 50 * 1024 * 1024;
const MAX_ATTACHMENTS = 100;
const MAX_RTF_OUTPUT_BYTES = 5 * 1024 * 1024;
const MAX_INLINE_ATTACHMENT_BYTES = 20 * 1024 * 1024;

function decodeMsgDataUrl(dataUrl) {
  const [header, payload] = String(dataUrl || "").split(",", 2);
  if (!payload) throw new Error("MSG file data is unavailable.");
  if (/;base64/i.test(header)) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes.buffer;
  }
  return new TextEncoder().encode(decodeURIComponent(payload)).buffer;
}

function asUint8Array(content) {
  if (content instanceof Uint8Array) return content;
  if (content instanceof ArrayBuffer) return new Uint8Array(content);
  if (ArrayBuffer.isView(content)) return new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
  return null;
}

function formatRecipient(recipient) {
  if (!recipient) return "";
  const name = String(recipient.name || "").replace(/^'|'$/g, "");
  const email = String(recipient.email || recipient.smtpAddress || "").replace(/^'|'$/g, "");
  if (name && email && name.toLowerCase() !== email.toLowerCase()) return name + " <" + email + ">";
  return email || name;
}

function formatBytes(value) {
  const size = Number(value) || 0;
  if (size < 1024) return size + " B";
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
  return (size / (1024 * 1024)).toFixed(2) + " MB";
}

function getAttachmentMimeType(fileName) {
  const extension = String(fileName || "").split(".").pop().toLowerCase();
  const types = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ods: "application/vnd.oasis.opendocument.spreadsheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", zip: "application/zip", tar: "application/x-tar", gz: "application/gzip", tgz: "application/gzip", csv: "text/csv", ics: "text/calendar", vcf: "text/vcard", txt: "text/plain", md: "text/markdown", json: "application/json", xml: "application/xml", html: "text/html", htm: "text/html", mp3: "audio/mpeg", wav: "audio/wav", mp4: "video/mp4", webm: "video/webm" };
  return types[extension] || "application/octet-stream";
}
function sanitizeEmailHtml(source) {
  try {
    const documentNode = new DOMParser().parseFromString(String(source || ""), "text/html");
    documentNode.querySelectorAll("script, iframe, frame, object, embed, form, base, link, style, meta[http-equiv]").forEach((node) => node.remove());
    for (const element of documentNode.querySelectorAll("*")) {
      for (const attribute of [...element.attributes]) {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim();
        if (name.startsWith("on") || ["srcset", "poster", "background", "action", "formaction", "xlink:href"].includes(name)) {
          element.removeAttribute(attribute.name);
          continue;
        }
        if (name === "src" && !/^data:image\/(?:png|jpe?g|gif|webp|bmp);base64,/i.test(value)) {
          element.removeAttribute(attribute.name);
          continue;
        }
        if (name === "href" && !/^(?:#|mailto:|tel:)/i.test(value)) {
          element.removeAttribute(attribute.name);
          continue;
        }
        if (name === "style") {
          element.setAttribute("style", value.replace(/url\s*\([^)]*\)|expression\s*\([^)]*\)/gi, ""));
        }
      }
    }
    return documentNode.documentElement.outerHTML;
  } catch {
    return "";
  }
}

export default function MsgInputEnvironment({ item }) {
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [message, setMessage] = useState(null);
  const [attachmentData, setAttachmentData] = useState([]);
  const [selectedAttachment, setSelectedAttachment] = useState(0);
  const [showHeaders, setShowHeaders] = useState(false);
  const [bodyMode, setBodyMode] = useState("text");
  const [attachmentPreviewMode, setAttachmentPreviewMode] = useState(true);
  const [docxPreviewText, setDocxPreviewText] = useState("");
  const [docxPreviewError, setDocxPreviewError] = useState("");
  const [richAttachmentText, setRichAttachmentText] = useState("");
  const [richAttachmentError, setRichAttachmentError] = useState("");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setError("");
    setMessage(null);
    setAttachmentData([]);
    setSelectedAttachment(0);
    setBodyMode("text");
    try {
      const buffer = decodeMsgDataUrl(item?.dataUrl);
      if (buffer.byteLength > MAX_MSG_BYTES) throw new Error("MSG preview is limited to 50 MB.");
      const reader = new MsgReader(buffer);
      const parsed = reader.getFileData();
      if (parsed?.error) throw new Error(parsed.error);
      if (!parsed || parsed.dataType !== "msg") throw new Error("This file is not a readable Outlook MSG message.");
      let htmlBody = String(parsed.bodyHtml || "");
      if (!htmlBody && parsed.html) {
        const htmlBytes = asUint8Array(parsed.html);
        if (htmlBytes) htmlBody = new TextDecoder("utf-8", { fatal: false }).decode(htmlBytes);
      }
      htmlBody = htmlBody ? sanitizeEmailHtml(htmlBody) : "";
      let rtfText = "";
      if (parsed.compressedRtf) {
        const compressedRtf = asUint8Array(parsed.compressedRtf);
        if (compressedRtf && compressedRtf.byteLength >= 16) {
          const header = new DataView(compressedRtf.buffer, compressedRtf.byteOffset, compressedRtf.byteLength);
          const compressedSize = header.getUint32(0, true);
          const expectedSize = header.getUint32(4, true);
          if (compressedSize >= 12 && compressedSize + 4 <= compressedRtf.byteLength && expectedSize <= MAX_RTF_OUTPUT_BYTES) {
            const decompressed = decompressRTF(Array.from(compressedRtf));
            if (decompressed.length > MAX_RTF_OUTPUT_BYTES) throw new Error("The decompressed RTF body exceeds the 5 MB preview limit.");
            const rtfSource = new TextDecoder("windows-1252", { fatal: false }).decode(new Uint8Array(decompressed));
            rtfText = decodeRtf(rtfSource);
          }
        }
      }
      const attachments = (parsed.attachments || []).slice(0, MAX_ATTACHMENTS).map((entry, index) => {
        let result = null;
        try { result = reader.getAttachment(entry); } catch { /* Preserve attachment metadata if extraction fails. */ }
        const bytes = asUint8Array(result?.content);
        return {
          index,
          fileName: String(result?.fileName || entry.fileName || entry.fileNameShort || "attachment-" + (index + 1)),
          size: bytes?.byteLength || Number(entry.contentLength) || 0,
          mimeType: getAttachmentMimeType(result?.fileName || entry.fileName || entry.fileNameShort),
          bytes,
        };
      });
      if (!active) return;
      setMessage({ ...parsed, previewHtml: htmlBody, previewRtfText: rtfText });
      setBodyMode(htmlBody ? "html" : rtfText ? "rtf" : "text");
      setAttachmentData(attachments);
      setStatus("ready");
    } catch (reason) {
      if (!active) return;
      setError(reason?.message || "Unable to parse this MSG file. It may be damaged or use an unsupported Outlook property.");
      setStatus("error");
    }
    return () => { active = false; };
  }, [item?.dataUrl]);


  const selected = attachmentData[selectedAttachment] || null;
  useEffect(() => {
    let active = true;
    setDocxPreviewText("");
    setDocxPreviewError("");
    setRichAttachmentText("");
    setRichAttachmentError("");
    if (!selected?.bytes) return () => { active = false; };
    const extension = selected.fileName.split(".").pop().toLowerCase();
    if (extension === "docx") {
      if (selected.bytes.byteLength > 5 * 1024 * 1024) {
        setDocxPreviewError("DOCX inline text preview is limited to 5 MB.");
        return () => { active = false; };
      }
      extractDocxText(new File([selected.bytes], selected.fileName, { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }))
        .then((value) => { if (active) setDocxPreviewText(value); })
        .catch((error) => { if (active) setDocxPreviewError(error?.message || "Unable to extract DOCX text."); });
    } else if (extension === "rtf") {
      if (selected.bytes.byteLength > 10 * 1024 * 1024) setRichAttachmentError("RTF inline text preview is limited to 10 MB.");
      else {
        try { setRichAttachmentText(decodeRtf(new TextDecoder("windows-1252").decode(selected.bytes))); }
        catch (error) { setRichAttachmentError(error?.message || "Unable to extract RTF text."); }
      }
    } else if (extension === "odt") {
      extractOdtTextFromBytes(selected.bytes)
        .then((value) => { if (active) setRichAttachmentText(value); })
        .catch((error) => { if (active) setRichAttachmentError(error?.message || "Unable to extract ODT text."); });
    }
    return () => { active = false; };
  }, [selected]);
  const selectedDataUrl = useMemo(() => {
    if (!selected?.bytes || selected.bytes.length > MAX_INLINE_ATTACHMENT_BYTES) return "";
    let binary = "";
    for (let offset = 0; offset < selected.bytes.length; offset += 32768) binary += String.fromCharCode(...selected.bytes.subarray(offset, offset + 32768));
    return "data:" + (selected.mimeType || "application/octet-stream") + ";base64," + btoa(binary);
  }, [selected]);
  const selectedText = useMemo(() => {
    if (!selected?.bytes) return "";
    const extension = selected.fileName.split(".").pop().toLowerCase();
    if (["txt","md","csv","ics","vcf","json","xml","html","htm","eml","log","yaml","yml","sql","js","jsx","ts","tsx","py","java","css","scss","sh","ps1","ini","toml"].includes(extension)) return new TextDecoder("utf-8", { fatal: false }).decode(selected.bytes);
    return "";
  }, [selected]);
  const previewItem = selected?.bytes && selectedDataUrl ? { fileName: selected.fileName, mimeType: selected.mimeType || "application/octet-stream", sizeBytes: selected.size, dataUrl: selectedDataUrl, textContent: selectedText || undefined } : null;
  const attachmentUrl = useMemo(() => {
    if (!selected?.bytes) return "";
    return URL.createObjectURL(new Blob([selected.bytes]));
  }, [selected]);
  useEffect(() => () => { if (attachmentUrl) URL.revokeObjectURL(attachmentUrl); }, [attachmentUrl]);

  const downloadAttachment = () => {
    if (!selected?.bytes) return;
    const anchor = document.createElement("a");
    anchor.href = attachmentUrl;
    anchor.download = selected.fileName;
    anchor.click();
  };

  const recipients = (message?.recipients || []).map(formatRecipient).filter(Boolean);
  const toRecipients = (message?.recipients || []).filter((recipient) => recipient.recipType === "to").map(formatRecipient).filter(Boolean);
  const ccRecipients = (message?.recipients || []).filter((recipient) => recipient.recipType === "cc").map(formatRecipient).filter(Boolean);
  const date = message?.messageDeliveryTime || message?.clientSubmitTime || message?.creationTime || "";

  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-3">
      <div className="min-w-0"><p className="truncate text-sm font-semibold">{item?.fileName || "Outlook message"}</p><p className="mt-1 text-[10px] text-gray-400">Outlook MSG preview · read-only · parsed locally</p></div>
      <span className="rounded-full border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{attachmentData.length} attachments</span>
    </header>
    {status === "loading" && <p className="p-5 text-sm text-gray-400">Reading Outlook message…</p>}
    {status === "error" && <div role="alert" className="p-5"><p className="text-sm text-red-300">{error}</p><p className="mt-2 text-xs text-gray-500">The original MSG file remains unchanged and available as an attachment.</p></div>}
    {status === "ready" && message && <div className="p-4">
      <h3 className="break-words text-base font-semibold">{message.subject || "(No subject)"}</h3>
      <dl className="mt-4 grid grid-cols-[72px_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
        <dt className="text-gray-500">From</dt><dd className="break-words text-gray-200">{[message.senderName, message.senderEmail].filter(Boolean).join(" · ") || "Unknown sender"}</dd>
        <dt className="text-gray-500">To</dt><dd className="break-words text-gray-200">{toRecipients.join(", ") || recipients.join(", ") || "—"}</dd>
        {ccRecipients.length > 0 && <><dt className="text-gray-500">Cc</dt><dd className="break-words text-gray-200">{ccRecipients.join(", ")}</dd></>}
        <dt className="text-gray-500">Date</dt><dd className="text-gray-200">{date ? new Date(date).toLocaleString() : "—"}</dd>
      </dl>
      <section className="mt-5 border-t border-gray-800 pt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-gray-300">Message body</h4>
          <div className="flex flex-wrap gap-1">
            {message.previewHtml && <button type="button" onClick={() => setBodyMode("html")} className={"rounded-md px-2 py-1 text-[10px] " + (bodyMode === "html" ? "bg-emerald-800 text-white" : "text-gray-400 hover:bg-gray-800")}>HTML</button>}
            {message.body && <button type="button" onClick={() => setBodyMode("text")} className={"rounded-md px-2 py-1 text-[10px] " + (bodyMode === "text" ? "bg-emerald-800 text-white" : "text-gray-400 hover:bg-gray-800")}>Plain text</button>}
            {message.previewRtfText && <button type="button" onClick={() => setBodyMode("rtf")} className={"rounded-md px-2 py-1 text-[10px] " + (bodyMode === "rtf" ? "bg-emerald-800 text-white" : "text-gray-400 hover:bg-gray-800")}>RTF text</button>}
          </div>
        </div>
        {bodyMode === "html" && message.previewHtml ? (
          <iframe title="Outlook HTML message body" srcDoc={message.previewHtml} sandbox="" referrerPolicy="no-referrer" className="h-[52vh] w-full rounded-lg bg-white" />
        ) : bodyMode === "rtf" && message.previewRtfText ? (
          <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900/70 p-3 text-sm leading-6 text-gray-200">{message.previewRtfText}</pre>
        ) : (
          <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900/70 p-3 text-sm leading-6 text-gray-200">{message.body || "No readable message body was found in this MSG file."}</pre>
        )}
      </section>
      {attachmentData.length > 0 && <section className="mt-5 border-t border-gray-800 pt-4">
        <h4 className="mb-2 text-xs font-semibold text-gray-300">Attachments</h4>
        <div className="flex flex-wrap gap-2">
          {attachmentData.map((attachment) => <button key={attachment.index} type="button" onClick={() => setSelectedAttachment(attachment.index)} className={"max-w-full truncate rounded-lg border px-3 py-2 text-left text-[11px] " + (selectedAttachment === attachment.index ? "border-emerald-700 bg-emerald-950/50 text-emerald-100" : "border-gray-700 text-gray-300 hover:bg-gray-800")}>
            {attachment.fileName} · {formatBytes(attachment.size)}
          </button>)}
        </div>
        {selected && <div className="mt-3 rounded-lg border border-gray-800 bg-gray-900/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0"><p className="break-all text-xs font-medium">{selected.fileName}</p><p className="mt-1 text-[10px] text-gray-500">{formatBytes(selected.size)}</p></div>
            <button type="button" onClick={downloadAttachment} disabled={!selected.bytes} className="rounded-lg bg-emerald-800 px-3 py-2 text-xs text-white hover:bg-emerald-700 disabled:opacity-40">Download</button>
          </div>
          {selected.bytes && <div className="mt-3">
            <button type="button" onClick={() => setAttachmentPreviewMode((value) => !value)} className="mb-2 rounded-md border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{attachmentPreviewMode ? "Hide inline preview" : "Show inline preview"}</button>
            {attachmentPreviewMode && previewItem && (
              (selected.fileName.toLowerCase().endsWith(".xlsx") || selected.fileName.toLowerCase().endsWith(".ods")) ? <SpreadsheetPreview item={previewItem} /> :
              selected.fileName.toLowerCase().endsWith(".pptx") ? <PresentationPreview item={previewItem} /> :
              [".zip", ".tar", ".tgz", ".tar.gz", ".gz"].some((extension) => selected.fileName.toLowerCase().endsWith(extension)) ? <ArchiveInputEnvironment item={previewItem} /> :
              selected.fileName.toLowerCase().endsWith(".csv") && selectedText ? <CsvInputEnvironment item={previewItem} source={selectedText} /> :
              [".ics", ".vcf"].some((extension) => selected.fileName.toLowerCase().endsWith(extension)) && selectedText ? <CalendarContactAttachmentPreview fileName={selected.fileName} source={selectedText} /> :
              ["png", "jpg", "jpeg", "gif", "webp", "bmp"].some((extension) => selected.fileName.toLowerCase().endsWith("." + extension)) ? <img src={attachmentUrl} alt={selected.fileName} className="max-h-72 max-w-full rounded-lg object-contain" /> :
              selected.fileName.toLowerCase().endsWith(".pdf") ? <iframe title={selected.fileName} src={attachmentUrl} className="h-72 w-full rounded-lg bg-white" /> :
              [".rtf", ".odt"].some((extension) => selected.fileName.toLowerCase().endsWith(extension)) ? (richAttachmentText ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-950 p-3 text-xs text-gray-200">{richAttachmentText}</pre> : <p className="text-[10px] text-amber-300">{richAttachmentError || "Extracting document text…"}</p>) :
              selected.fileName.toLowerCase().endsWith(".docx") ? (docxPreviewText ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-950 p-3 text-xs text-gray-200">{docxPreviewText}</pre> : <p className="text-[10px] text-amber-300">{docxPreviewError || "Extracting Word document text…"}</p>) :
              ["html", "htm", "svg"].some((extension) => selected.fileName.toLowerCase().endsWith("." + extension)) && selectedText ? <iframe title={selected.fileName} srcDoc={selectedText} sandbox="" referrerPolicy="no-referrer" className="h-72 w-full rounded-lg bg-white" /> :
              ["txt", "md", "json", "xml", "log", "yaml", "yml", "sql", "js", "jsx", "ts", "tsx", "py", "java", "css", "scss", "sh", "ps1", "ini", "toml"].some((extension) => selected.fileName.toLowerCase().endsWith("." + extension)) && selectedText ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-950 p-3 text-xs text-gray-200">{selectedText}</pre> :
              ["mp3", "wav", "ogg", "m4a", "aac"].some((extension) => selected.fileName.toLowerCase().endsWith("." + extension)) ? <audio controls src={selectedDataUrl} className="w-full" /> :
              ["mp4", "webm", "mov"].some((extension) => selected.fileName.toLowerCase().endsWith("." + extension)) ? <video controls src={selectedDataUrl} className="max-h-72 w-full" /> :
              <p className="text-[10px] text-gray-500">{selected.size > MAX_INLINE_ATTACHMENT_BYTES ? "Inline preview is limited to 20 MB per attachment. Download this file to open it." : "Inline preview is not available for this file type yet. Download the attachment to open it."}</p>
            )}
          </div>}
          {!selected.bytes && <p className="mt-2 text-[10px] text-amber-300">Attachment metadata is available, but its binary content could not be extracted.</p>}
        </div>}
      </section>}
      {message.headers && <section className="mt-5 border-t border-gray-800 pt-3">
        <button type="button" onClick={() => setShowHeaders((value) => !value)} className="text-xs text-emerald-300 hover:text-emerald-200">{showHeaders ? "Hide" : "Show"} original message headers</button>
        {showHeaders && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900 p-3 text-[10px] text-gray-400">{message.headers}</pre>}
      </section>}
      {attachmentData.length >= MAX_ATTACHMENTS && <p className="mt-3 text-[10px] text-amber-300">Only the first 100 attachments are shown.</p>}
    </div>}
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">MSG parsing is read-only. HTML is rendered in a sandboxed frame; compressed RTF is decompressed and shown as extracted text (rich formatting is not preserved).</footer>
  </section>;
}
