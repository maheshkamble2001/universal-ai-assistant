import { useEffect, useRef, useState } from "react";
import MarkdownMessage from "./MarkdownMessage.jsx";

const ACTION_ICONS = {
  preview: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></>,
};

function IconAction({ icon, label, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label}
      className="inline-flex h-11 min-h-11 min-w-11 w-11 shrink-0 items-center justify-center rounded-lg border border-current/15 opacity-80 transition hover:bg-black/15 hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ACTION_ICONS[icon]}
      </svg>
    </button>
  );
}

function formatMessageType(message) {
  const content = String(message?.content || "");
  if (message?.markdownAttachment) return "Markdown document";
  if (message?.hasAttachments) return "Message with attachments";
  if (/^\s*(?:#{1,6}\s|\`\`\`|[-*+]\s)/m.test(content)) return "Formatted text / Markdown";
  if (/^\s*(?:const |let |function |class |import |export |def |SELECT\s)/m.test(content)) return "Code / technical text";
  return "Plain text";
}

async function writeClipboardText(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy browser copy method when permission is denied.
    }
  }

  if (typeof document === "undefined" || typeof document.execCommand !== "function") return false;

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.setAttribute("aria-hidden", "true");
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    textarea.remove();
  }
  return copied;
}

export default function ChatMessageEnvironment({ message, onRetry, onPreviewAttachment, retryDisabled = false, retryTitle = "Retry this message" }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const previewCloseButtonRef = useRef(null);
  const returnFocusRef = useRef(null);
  useEffect(() => {
    if (!previewOpen) return undefined;
    returnFocusRef.current = document.activeElement;
    previewCloseButtonRef.current?.focus();
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPreviewOpen(false);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("keydown", handleEscape);
      const target = returnFocusRef.current;
      if (target && typeof target.focus === "function" && document.contains(target)) target.focus();
      returnFocusRef.current = null;
    };
  }, [previewOpen]);
  const isUser = message?.role === "user";
  const content = String(message?.content || "");
  const title = isUser ? "Your message" : "Aether response";
  const type = formatMessageType(message);

  async function copyContent() {
    if (!content) {
      setCopyStatus("There is no message text to copy.");
      return;
    }
    const copied = await writeClipboardText(content);
    setCopyStatus(copied ? "Message copied." : "Copy failed. Your browser blocked clipboard access.");
  }

  async function shareContent() {
    const text = [content, message?.markdownAttachment?.textContent].filter(Boolean).join("\n\n");
    try {
      if (navigator.share) await navigator.share({ title, text });
      else await navigator.clipboard.writeText(text);
    } catch (error) {
      if (error?.name !== "AbortError") {
        try { await navigator.clipboard.writeText(text); } catch { /* share/copy unavailable */ }
      }
    }
  }

  function downloadContent() {
    const text = [content, message?.markdownAttachment?.textContent].filter(Boolean).join("\n\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = isUser ? "user-message.txt" : "ai-response.txt";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <div className={`mt-3 flex min-w-0 flex-wrap items-center gap-2 border-t pt-3 sm:gap-2.5 ${isUser ? "border-white/15" : "border-gray-700"}`}>
        <IconAction icon="preview" label="Preview sent message" onClick={() => setPreviewOpen(true)} />
        <IconAction icon="copy" label={copyStatus === "Message copied." ? "Copied" : "Copy message"} onClick={() => void copyContent()} />
        <IconAction icon="share" label="Share message" onClick={() => void shareContent()} />
        <IconAction icon="download" label="Download message" onClick={downloadContent} />
        {isUser && (
          <button type="button" onClick={onRetry} disabled={retryDisabled} title={retryTitle} aria-label="Retry message" className="inline-flex h-11 min-h-11 min-w-11 w-11 shrink-0 items-center justify-center rounded-md opacity-80 transition hover:bg-black/15 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-35">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" /><path d="M3 3v5h5" />
            </svg>
          </button>
        )}
        {copyStatus && <span role="status" aria-live="polite" className="text-xs opacity-80">{copyStatus}</span>}
      </div>
      {previewOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label={title + " preview"}>
          <section className="flex max-h-full min-h-0 w-full max-w-5xl min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-700 bg-gray-950 text-gray-100 shadow-2xl">
            <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-gray-800 p-3 sm:p-4">
              <div><h3 className="text-sm font-semibold">{title} Environment</h3><p className="mt-1 text-[11px] text-gray-400">{type}{message?.attachmentNames?.length ? ` · ${message.attachmentNames.length} attachment(s)` : ""}</p></div>
              <div className="flex flex-wrap gap-2">
                <IconAction icon="copy" label={copyStatus === "Message copied." ? "Copied" : "Copy message"} onClick={() => void copyContent()} />
                <IconAction icon="share" label="Share message" onClick={() => void shareContent()} />
                <IconAction icon="download" label="Download message" onClick={downloadContent} />
                <button ref={previewCloseButtonRef} type="button" onClick={() => setPreviewOpen(false)} className="min-h-11 rounded-lg bg-gray-800 px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">Close ×</button>
                {copyStatus && <span role="status" aria-live="polite" className="self-center text-xs text-gray-300">{copyStatus}</span>}
              </div>
            </header>
            <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-auto overscroll-contain p-3 sm:space-y-4 sm:p-4">
              <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                <h4 className="mb-2 text-xs font-semibold text-gray-300">Message content</h4>
                {isUser ? <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7">{content || "No text content."}</pre> : <MarkdownMessage content={content || "No text content."} />}
              </section>
              {Array.isArray(message?.imagePreviews) && message.imagePreviews.length > 0 && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">Image attachments</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{message.imagePreviews.map((src, index) => <img key={index} src={src} alt={`Attached image ${index + 1}`} className="max-h-64 w-full rounded-lg object-contain" />)}</div>
                </section>
              )}
              {Array.isArray(message?.attachmentNames) && message.attachmentNames.length > 0 && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">Attachments</h4>
                  <ul className="space-y-1 text-xs text-gray-300">{message.attachmentNames.map((name, index) => <li key={`${name}-${index}`}>📎 {name}</li>)}</ul>
                </section>
              )}              {(() => {
                const files = [
                  ...(Array.isArray(message?.serverStorageAttachments) ? message.serverStorageAttachments.map((file) => ({ ...file, attachmentKind: "Sent attachment" })) : []),
                  ...(Array.isArray(message?.generatedFiles) ? message.generatedFiles.map((file) => ({ ...file, attachmentKind: "AI generated file" })) : []),
                ];
                if (!files.length) return null;
                return (
                  <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                    <h4 className="mb-2 text-xs font-semibold text-gray-300">File preview environment</h4>
                    <ul className="space-y-2">
                      {files.map((file, index) => (
                        <li key={file.id || `${file.fileName || "attachment"}-${index}`} className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-800 p-2">
                          <span className="min-w-0 flex-1 break-all text-xs text-gray-300">
                            <span className="mr-2 text-[10px] text-gray-500">{file.attachmentKind}</span>
                            {file.fileName || "Attachment"}
                          </span>
                          {file.id && onPreviewAttachment && (
                            <button type="button" onClick={() => onPreviewAttachment(file)} className="rounded-md border border-emerald-700/60 px-3 py-1.5 text-[11px] text-emerald-300 hover:bg-emerald-950/50">Open preview</button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })()}
              {message?.markdownAttachment && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">{message.markdownAttachment.fileName || "Markdown attachment"}</h4>
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-6">{message.markdownAttachment.textContent}</pre>
                </section>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
