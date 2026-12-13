import { useState } from "react";

function formatMessageType(message) {
  const content = String(message?.content || "");
  if (message?.markdownAttachment) return "Markdown document";
  if (message?.hasAttachments) return "Message with attachments";
  if (/^\s*(?:#{1,6}\s|\`\`\`|[-*+]\s)/m.test(content)) return "Formatted text / Markdown";
  if (/^\s*(?:const |let |function |class |import |export |def |SELECT\s)/m.test(content)) return "Code / technical text";
  return "Plain text";
}

export default function ChatMessageEnvironment({ message, onRetry, retryDisabled = false, retryTitle = "Retry this message" }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const isUser = message?.role === "user";
  const content = String(message?.content || "");
  const title = isUser ? "Your message" : "AI response";
  const type = formatMessageType(message);

  async function copyContent() {
    const parts = [content, message?.markdownAttachment?.textContent].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join("\n\n"));
    } catch {
      // Clipboard permissions can be unavailable in non-secure contexts.
    }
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
      <div className={`mt-2 flex flex-wrap items-center gap-2 border-t pt-2 ${isUser ? "border-white/15" : "border-gray-700"}`}>
        <button type="button" onClick={() => setPreviewOpen(true)} className="rounded-md px-2 py-1 text-[10px] opacity-80 transition hover:bg-black/15 hover:opacity-100" title={`Preview ${isUser ? "sent message" : "AI response"}`}>Preview</button>
        <button type="button" onClick={() => void copyContent()} className="rounded-md px-2 py-1 text-[10px] opacity-80 transition hover:bg-black/15 hover:opacity-100" title="Copy message">Copy</button>
        <button type="button" onClick={() => void shareContent()} className="rounded-md px-2 py-1 text-[10px] opacity-80 transition hover:bg-black/15 hover:opacity-100" title="Share message">Share</button>
        <button type="button" onClick={downloadContent} className="rounded-md px-2 py-1 text-[10px] opacity-80 transition hover:bg-black/15 hover:opacity-100" title="Download message">Download</button>
        {isUser && (
          <button type="button" onClick={onRetry} disabled={retryDisabled} title={retryTitle} aria-label="Retry message" className="inline-flex h-7 w-7 items-center justify-center rounded-md opacity-80 transition hover:bg-black/15 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-35">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" /><path d="M3 3v5h5" />
            </svg>
          </button>
        )}
      </div>
      {previewOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`${title} preview`}>
          <section className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-gray-700 bg-gray-950 text-gray-100 shadow-2xl">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 p-4">
              <div><h3 className="text-sm font-semibold">{title} Environment</h3><p className="mt-1 text-[11px] text-gray-400">{type}{message?.attachmentNames?.length ? ` · ${message.attachmentNames.length} attachment(s)` : ""}</p></div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copyContent()} className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs">Copy</button>
                <button type="button" onClick={() => void shareContent()} className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs">Share</button>
                <button type="button" onClick={downloadContent} className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs">Download</button>
                <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs">Close ×</button>
              </div>
            </header>
            <div className="min-h-0 flex-1 space-y-4 overflow-auto p-4">
              <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                <h4 className="mb-2 text-xs font-semibold text-gray-300">Message content</h4>
                <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7">{content || "No text content."}</pre>
              </section>
              {Array.isArray(message?.imagePreviews) && message.imagePreviews.length > 0 && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">Image attachments</h4>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{message.imagePreviews.map((src, index) => <img key={index} src={src} alt={`Attached image ${index + 1}`} className="max-h-64 w-full rounded-lg object-contain" />)}</div>
                </section>
              )}
              {Array.isArray(message?.attachmentNames) && message.attachmentNames.length > 0 && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">Attachments</h4>
                  <ul className="space-y-1 text-xs text-gray-300">{message.attachmentNames.map((name, index) => <li key={`${name}-${index}`}>📎 {name}</li>)}</ul>
                </section>
              )}
              {message?.markdownAttachment && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">{message.markdownAttachment.fileName || "Markdown attachment"}</h4>
                  <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-6">{message.markdownAttachment.textContent}</pre>
                </section>
              )}
              {Array.isArray(message?.knowledgeSources) && message.knowledgeSources.length > 0 && (
                <section className="rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                  <h4 className="mb-2 text-xs font-semibold text-gray-300">AI knowledge sources</h4>
                  <ul className="space-y-1 text-xs text-gray-400">{message.knowledgeSources.map((source) => <li key={source.documentId}>{source.title}{Number.isSafeInteger(source.versionNumber) ? ` · v${source.versionNumber}` : ""}</li>)}</ul>
                </section>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
