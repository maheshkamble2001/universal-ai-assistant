import React, { useState } from "react";

const icons = {
  preview: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
  share: <><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4"/></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></>,
  remove: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></>,
};

function ActionButton({ type, label, onClick, disabled = false }) {
  return <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label}
    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-current/15 opacity-80 transition hover:bg-white/10 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 focus-visible:ring-offset-gray-950 disabled:cursor-not-allowed disabled:opacity-30">
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[type]}</svg>
  </button>;
}

export default function InputAttachmentActions({ item, onPreview, onRemove, disabled = false }) {
  const [actionStatus, setActionStatus] = useState("");
  const runAction = async (action) => {
    setActionStatus("");
    try { await action(); }
    catch (error) { setActionStatus(error?.message || "This action is not supported by the current browser."); }
  };
  const getBlob = async () => {
    if (!item?.dataUrl) return null;
    const response = await fetch(item.dataUrl);
    if (!response.ok) throw new Error("Unable to read attachment data.");
    return response.blob();
  };
  const copy = async () => {
    if (item?.textContent && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(item.textContent);
      return;
    }
    const blob = await getBlob();
    if (blob && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      await navigator.clipboard.write([new ClipboardItem({ [blob.type || "application/octet-stream"]: blob })]);
      return;
    }
    throw new Error("Copy is unavailable for this file in the current browser.");
  };
  const share = async () => {
    const blob = await getBlob();
    if (blob && navigator.share && typeof File !== "undefined") {
      const file = new File([blob], item.fileName || "attachment", { type: item.mimeType || blob.type });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: file.name });
        return;
      }
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(item?.textContent || item?.fileName || "");
      return;
    }
    throw new Error("Sharing is not supported by this browser.");
  };
  const download = async () => {
    if (!item?.dataUrl) throw new Error("The attachment data is unavailable.");
    const blob = await getBlob();
    if (!blob) throw new Error("Unable to prepare the attachment for download.");
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = item.fileName || "attachment";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className="flex max-w-full flex-wrap items-center gap-1">
    <ActionButton type="preview" label="Preview attachment" onClick={() => onPreview?.(item)} disabled={disabled}/>
    <ActionButton type="copy" label="Copy attachment content" onClick={() => void runAction(copy)} disabled={disabled || (!item?.textContent && !item?.dataUrl)}/>
    <ActionButton type="share" label="Share attachment" onClick={() => void runAction(share)} disabled={disabled}/>
    <ActionButton type="download" label="Download attachment" onClick={() => void runAction(download)} disabled={disabled || !item?.dataUrl}/>
    <ActionButton type="remove" label="Remove attachment" onClick={onRemove} disabled={disabled}/>
    {actionStatus && <span role="alert" className="max-w-48 break-words text-[10px] leading-4 text-amber-300">{actionStatus}</span>}
  </div>;
}
