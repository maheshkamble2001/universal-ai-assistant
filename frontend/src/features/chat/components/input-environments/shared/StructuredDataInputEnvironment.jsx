import React, { useEffect, useMemo, useState } from "react";

function validateAndFormat(source, type) {
  if (type === "json") {
    try {
      const parsed = JSON.parse(source);
      return { valid: true, message: "Valid JSON", formatted: JSON.stringify(parsed, null, 2), error: "" };
    } catch (error) {
      return { valid: false, message: "Invalid JSON", formatted: source, error: error.message || "JSON syntax error" };
    }
  }
  try {
    const document = new DOMParser().parseFromString(source, "application/xml");
    const parserError = document.querySelector("parsererror");
    if (parserError) return { valid: false, message: "Invalid XML", formatted: source, error: parserError.textContent || "XML syntax error" };
    const serialized = new XMLSerializer().serializeToString(document);
    return { valid: true, message: "Valid XML", formatted: serialized.replace(/>\s*</g, ">\n<"), error: "" };
  } catch (error) {
    return { valid: false, message: "Invalid XML", formatted: source, error: error.message || "XML syntax error" };
  }
}

function toDataUrl(source) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare the edited file."));
    reader.onerror = () => reject(new Error("Unable to prepare the edited file."));
    reader.readAsDataURL(new Blob([source], { type: "text/plain;charset=utf-8" }));
  });
}

export default function StructuredDataInputEnvironment({ item, source, onReplace }) {
  const type = /\.json$/i.test(item?.fileName || "") ? "json" : "xml";
  const [draft, setDraft] = useState(source || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showFormatted, setShowFormatted] = useState(true);
  const validation = useMemo(() => validateAndFormat(draft, type), [draft, type]);
  const lineCount = draft ? draft.split(/\r\n|\r|\n/).length : 0;

  useEffect(() => {
    setDraft(source || "");
    setError("");
    setShowFormatted(true);
  }, [item, source]);

  function formatDocument() {
    if (!validation.valid) return;
    setDraft(validation.formatted);
    setShowFormatted(true);
  }

  async function saveChanges() {
    if (!onReplace || !validation.valid) return;
    setSaving(true);
    setError("");
    try {
      const mimeType = type === "json" ? "application/json;charset=utf-8" : "application/xml;charset=utf-8";
      const blob = new Blob([draft], { type: mimeType });
      const dataUrl = await toDataUrl(draft);
      onReplace({ ...item, dataUrl, textContent: draft, mimeType, sizeBytes: blob.size, edited: true });
    } catch (saveError) {
      setError(saveError?.message || "Unable to save structured data.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="overflow-hidden rounded-xl border border-gray-700">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 bg-gray-900 p-3">
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-primary/15 px-2 py-1 text-[11px] font-semibold uppercase text-primary">{type}</span>
        <span className={validation.valid ? "text-[11px] text-emerald-300" : "text-[11px] text-amber-300"}>{validation.message}</span>
      </div>
      <span className="text-[11px] text-gray-500">{lineCount} lines · {new Blob([draft]).size.toLocaleString()} bytes</span>
    </header>
    <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 p-2">
      <button type="button" onClick={formatDocument} disabled={!validation.valid} className="rounded-lg bg-primary px-3 py-1.5 text-xs text-white disabled:opacity-40">Format {type.toUpperCase()}</button>
      <button type="button" onClick={() => setShowFormatted((value) => !value)} className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300">{showFormatted ? "Show editor only" : "Show formatted preview"}</button>
      <span className="ml-auto text-[11px] text-gray-500">Validation runs as you edit</span>
    </div>
    <div className="grid gap-3 p-3">
      <label className="grid gap-1 text-xs text-gray-400">Edit {type.toUpperCase()}
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} aria-label={type.toUpperCase() + " editor"} className="min-h-[45vh] w-full resize-y rounded-lg border border-gray-700 bg-gray-950 p-3 font-mono text-xs leading-5 text-gray-200 outline-none focus:border-sky-500" />
      </label>
      {showFormatted && validation.valid && <div className="overflow-hidden rounded-lg border border-gray-800">
        <div className="border-b border-gray-800 bg-gray-900 px-3 py-2 text-[11px] text-gray-400">Formatted preview</div>
        <pre className="max-h-[35vh] overflow-auto whitespace-pre-wrap break-words bg-gray-950 p-3 font-mono text-xs leading-5 text-gray-200">{validation.formatted}</pre>
      </div>}
      {!validation.valid && <p role="alert" className="rounded-lg border border-amber-800/60 bg-amber-950/20 p-2 text-xs text-amber-200">{validation.error}</p>}
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      <div className="flex justify-end">
        <button type="button" onClick={() => void saveChanges()} disabled={!onReplace || !validation.valid || saving || draft === source} className="rounded-lg bg-primary text-primary-foreground px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{saving ? "Saving…" : "Save changes to input"}</button>
      </div>
    </div>
  </section>;
}
