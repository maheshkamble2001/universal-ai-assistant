import React, { useEffect, useMemo, useState } from "react";
import { PSTFile } from "pst-parser";

const MAX_PST_BYTES = 150 * 1024 * 1024;
const MAX_FOLDERS = 300;
const MAX_MESSAGES = 2000;

function decodeDataUrl(dataUrl) {
  const [header, payload] = String(dataUrl || "").split(",", 2);
  if (!payload) throw new Error("PST file data is unavailable.");
  if (/;base64/i.test(header)) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes.buffer;
  }
  return new TextEncoder().encode(decodeURIComponent(payload)).buffer;
}

function readFolderTree(root) {
  const folders = [];
  const messages = [];
  const queue = [{ folder: root, parent: "", depth: 0 }];
  const seen = new Set();
  while (queue.length && folders.length < MAX_FOLDERS && messages.length < MAX_MESSAGES) {
    const current = queue.shift();
    if (!current.folder || seen.has(current.folder.nid)) continue;
    seen.add(current.folder.nid);
    const id = String(current.folder.nid);
    const name = current.folder.displayName || (current.depth === 0 ? "Personal Folders" : "Folder " + id);
    folders.push({ id, name, parent: current.parent, depth: current.depth, count: Number(current.folder.contentCount) || 0, unread: Number(current.folder.unreadCount) || 0 });
    const entries = current.folder.getContents(0, Math.min(Number(current.folder.contentCount) || 0, MAX_MESSAGES - messages.length));
    for (const entry of entries) {
      try {
        const message = current.folder.getMessage(entry.nid);
        if (!message) continue;
        messages.push({
          id: String(message.nid),
          folderId: id,
          folderName: name,
          subject: message.subject || "(No subject)",
          body: message.body || "",
          html: message.bodyHTML || "",
          hasAttachments: Boolean(message.hasAttachments),
          attachmentCount: message.getAttachmentEntries?.().length || 0,
          recipients: message.getAllRecipients?.() || [],
          properties: message.getAllProperties?.() || {},
          parserMessage: message,
        });
      } catch {
        // Skip an individual malformed message while keeping other folders readable.
      }
    }
    if (current.depth < 20 && current.folder.hasSubfolders) {
      for (const entry of current.folder.getSubFolderEntries()) {
        try { queue.push({ folder: current.folder.getSubFolder(entry.nid), parent: id, depth: current.depth + 1 }); } catch { /* Ignore broken folder entries. */ }
      }
    }
  }
  return { folders, messages, truncated: queue.length > 0 || messages.length >= MAX_MESSAGES || folders.length >= MAX_FOLDERS };
}

function firstValue(properties, names) {
  for (const [key, value] of Object.entries(properties || {})) {
    if (names.some((name) => key.toLowerCase().includes(name.toLowerCase())) && value != null) {
      if (value instanceof ArrayBuffer) continue;
      if (typeof value === "string" || typeof value === "number" || value instanceof Date) return value;
    }
  }
  return "";
}

export default function PstInputEnvironment({ item }) {
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [folders, setFolders] = useState([]);
  const [messages, setMessages] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState("");
  const [selectedMessage, setSelectedMessage] = useState("");
  const [mode, setMode] = useState("plain");
  const [selectedAttachmentIndex, setSelectedAttachmentIndex] = useState(0);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setError("");
    setFolders([]);
    setMessages([]);
    setSelectedFolder("");
    setSelectedMessage("");
    try {
      const buffer = decodeDataUrl(item?.dataUrl);
      if (buffer.byteLength > MAX_PST_BYTES) throw new Error("PST preview is limited to 150 MB.");
      const pst = new PSTFile(buffer);
      const store = pst.getMessageStore();
      if (!store) throw new Error("This PST file does not contain a readable message store.");
      if (store.hasPassword) throw new Error("This PST appears to be password-protected. Password-protected files are not supported.");
      const result = readFolderTree(store.getRootFolder());
      if (!active) return;
      setFolders(result.folders);
      setMessages(result.messages);
      setTruncated(result.truncated);
      setSelectedFolder(result.folders[0]?.id || "");
      setSelectedMessage(result.messages[0]?.id || "");
      setStatus("ready");
    } catch (reason) {
      if (!active) return;
      setError(reason?.message || "Unable to parse this PST file. It may be damaged or use an unsupported PST feature.");
      setStatus("error");
    }
    return () => { active = false; };
  }, [item?.dataUrl]);

  const folderMessages = useMemo(() => messages.filter((message) => message.folderId === selectedFolder), [messages, selectedFolder]);
  const selected = folderMessages.find((message) => message.id === selectedMessage) || folderMessages[0] || null;
  useEffect(() => {
    if (folderMessages.length) setSelectedMessage(folderMessages[0].id);
    else setSelectedMessage("");
  }, [selectedFolder]);

  const propertyDate = selected ? firstValue(selected.properties, ["DeliveryTime", "ClientSubmitTime", "CreationTime"]) : "";
  const dateLabel = propertyDate instanceof Date ? propertyDate.toLocaleString() : String(propertyDate || "");
  const attachments = useMemo(() => {
    if (!selected?.parserMessage) return [];
    try {
      return (selected.parserMessage.getAttachmentEntries?.() || []).map((entry, index) => {
        let detail = {};
        try { detail = selected.parserMessage.getAttachment(index) || {}; } catch { /* Preserve metadata when an attachment is damaged. */ }
        const data = detail.attachDataBinary || detail.attachDataObject || null;
        const filename = detail.attachLongFilename || detail.attachFilename || entry.attachLongFilename || entry.attachFilename || "attachment-" + (index + 1);
        const mimeType = detail.attachMimeTag || "application/octet-stream";
        const buffer = data instanceof ArrayBuffer ? data : ArrayBuffer.isView(data) ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : null;
        return { index, filename: String(filename), mimeType: String(mimeType), size: buffer?.byteLength || Number(detail.attachSize) || 0, buffer };
      });
    } catch { return []; }
  }, [selected?.id]);
  const activeAttachment = attachments[selectedAttachmentIndex] || null;
  const attachmentUrl = useMemo(() => activeAttachment?.buffer ? URL.createObjectURL(new Blob([activeAttachment.buffer], { type: activeAttachment.mimeType })) : "", [activeAttachment]);
  useEffect(() => () => { if (attachmentUrl) URL.revokeObjectURL(attachmentUrl); }, [attachmentUrl]);
  useEffect(() => { setSelectedAttachmentIndex(0); }, [selected?.id]);
  const downloadAttachment = () => {
    if (!activeAttachment?.buffer) return;
    const url = URL.createObjectURL(new Blob([activeAttachment.buffer], { type: activeAttachment.mimeType }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = activeAttachment.filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };


  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-3">
      <div><p className="text-sm font-semibold">{item?.fileName || "Outlook PST mailbox"}</p><p className="mt-1 text-[10px] text-gray-400">Read-only Outlook mailbox preview · parsed locally</p></div>
      <span className="rounded-full border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{messages.length} messages</span>
    </header>
    {status === "loading" && <p className="p-5 text-sm text-gray-400">Reading Outlook mailbox…</p>}
    {status === "error" && <div role="alert" className="p-5"><p className="text-sm text-red-300">{error}</p><p className="mt-2 text-xs text-gray-500">The original PST file is unchanged and remains available as an attachment.</p></div>}
    {status === "ready" && <div className="grid min-h-[440px] md:grid-cols-[180px_minmax(200px,0.9fr)_minmax(0,1.7fr)]">
      <aside className="max-h-[55vh] overflow-auto border-b border-gray-800 p-2 md:border-b-0 md:border-r">
        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Folders</p>
        {folders.map((folder) => <button key={folder.id} type="button" onClick={() => setSelectedFolder(folder.id)} style={{ paddingLeft: 8 + folder.depth * 12 }} className={"mb-1 flex w-full items-center justify-between gap-2 rounded-lg py-2 pr-2 text-left text-xs " + (selectedFolder === folder.id ? "bg-emerald-900/50 text-emerald-100" : "text-gray-300 hover:bg-gray-800")}>
          <span className="truncate">{folder.name}</span><span className="shrink-0 text-[10px] text-gray-500">{folder.count}</span>
        </button>)}
      </aside>
      <aside className="max-h-[55vh] overflow-auto border-b border-gray-800 p-2 md:border-b-0 md:border-r">
        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Messages · {folderMessages.length}</p>
        {folderMessages.map((message) => <button key={message.id} type="button" onClick={() => { setSelectedMessage(message.id); setMode("plain"); }} className={"mb-1 block w-full rounded-lg p-3 text-left " + (selected?.id === message.id ? "bg-emerald-900/50" : "hover:bg-gray-800")}>
          <p className="break-words text-xs font-semibold">{message.subject}</p><p className="mt-1 text-[10px] text-gray-400">{message.hasAttachments ? "Attachment(s)" : "No attachments"}</p>
        </button>)}
        {!folderMessages.length && <p className="p-3 text-xs text-gray-500">No messages in this folder.</p>}
      </aside>
      <main className="min-w-0 p-4">
        {selected ? <>
          <h3 className="break-words text-base font-semibold">{selected.subject}</h3>
          {dateLabel && <p className="mt-2 text-[10px] text-gray-500">{dateLabel}</p>}
          <p className="mt-2 text-[10px] text-gray-400">{attachments.length} attachment(s)</p>
          <div className="mt-4 flex gap-2 border-b border-gray-800 pb-2">
            <button type="button" onClick={() => setMode("plain")} disabled={!selected.body} className={"rounded-lg px-3 py-1.5 text-xs disabled:opacity-40 " + (mode === "plain" ? "bg-emerald-800" : "hover:bg-gray-800")}>Plain text</button>
            <button type="button" onClick={() => setMode("html")} disabled={!selected.html} className={"rounded-lg px-3 py-1.5 text-xs disabled:opacity-40 " + (mode === "html" ? "bg-emerald-800" : "hover:bg-gray-800")}>HTML body</button>
          </div>
          {mode === "html" && selected.html ? <iframe title={selected.subject + " email body"} srcDoc={selected.html} sandbox="" referrerPolicy="no-referrer" className="mt-3 h-[48vh] w-full rounded-lg bg-white" /> : <pre className="mt-3 max-h-[48vh] overflow-auto whitespace-pre-wrap break-words text-sm leading-6 text-gray-200">{selected.body || "No readable message body was found."}</pre>}
          {attachments.length > 0 && <section className="mt-5 border-t border-gray-800 pt-4">
            <h4 className="mb-2 text-xs font-semibold text-gray-200">Attachments</h4>
            <div className="flex flex-wrap gap-2">
              {attachments.map((attachment) => <button key={attachment.index} type="button" onClick={() => setSelectedAttachmentIndex(attachment.index)} className={"max-w-full truncate rounded-lg border px-3 py-2 text-left text-[11px] " + (selectedAttachmentIndex === attachment.index ? "border-emerald-700 bg-emerald-950/50 text-emerald-100" : "border-gray-700 text-gray-300 hover:bg-gray-800")}>
                {attachment.filename} · {(attachment.size / 1024).toFixed(1)} KB
              </button>)}
            </div>
            {activeAttachment && <div className="mt-3 rounded-lg border border-gray-800 bg-gray-900/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><p className="break-all text-xs font-medium">{activeAttachment.filename}</p><p className="mt-1 text-[10px] text-gray-500">{activeAttachment.mimeType} · {(activeAttachment.size / 1024).toFixed(1)} KB</p></div>
                <button type="button" onClick={downloadAttachment} disabled={!activeAttachment.buffer} className="rounded-lg bg-emerald-800 px-3 py-2 text-xs text-white hover:bg-emerald-700 disabled:opacity-40">Download</button>
              </div>
              {attachmentUrl && activeAttachment.mimeType.startsWith("image/") && <img src={attachmentUrl} alt={activeAttachment.filename} className="mt-3 max-h-72 max-w-full rounded-lg object-contain" />}
              {attachmentUrl && activeAttachment.mimeType === "application/pdf" && <iframe title={activeAttachment.filename} src={attachmentUrl} className="mt-3 h-72 w-full rounded-lg bg-white" />}
              {!activeAttachment.buffer && <p className="mt-2 text-[10px] text-amber-300">Parser did not expose readable binary data for this attachment. Metadata is shown; original PST remains unchanged.</p>}
            </div>}
          </section>}
        </> : <p className="p-5 text-xs text-gray-500">Select a message to preview.</p>}
      </main>
    </div>}
    {truncated && <p className="border-t border-amber-900/60 bg-amber-950/30 px-3 py-2 text-[10px] text-amber-200">Preview limited to the first 300 folders and 2,000 messages to protect browser memory.</p>}
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">PST parsing is read-only. Some PST variants and properties may not be supported by the parser.</footer>
  </section>;
}
