import React, { useEffect, useMemo, useState } from "react";
import { parseTar, parseZip, createZip, createTar, compressArchiveData, decompressArchiveData } from "./archiveParser.js";

const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 150 * 1024 * 1024;
const MAX_NESTED_DEPTH = 2;
const MAX_TOTAL_ENTRIES = 500;

function dataUrlToBytes(dataUrl) {
  const payload = String(dataUrl || "").split(",")[1] || "";
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function isSupportedArchive(path) {
  return /\.(zip|tar|tgz|tar\.gz|gz)$/i.test(String(path || ""));
}

async function parseArchiveBytes(fileName, source) {
  if (!(source instanceof Uint8Array)) throw new Error("Archive file data is unavailable.");
  if (source.byteLength > MAX_ARCHIVE_BYTES) throw new Error("Archive exceeds the 100 MB upload preview limit.");
  const name = String(fileName || "").toLowerCase();
  if (name.endsWith(".zip")) return parseZip(source);
  if (name.endsWith(".tar")) return parseTar(source);
  if (name.endsWith(".tgz") || name.endsWith(".tar.gz")) {
    return parseTar(await decompressArchiveData(source, "gzip", MAX_EXPANDED_BYTES));
  }
  if (name.endsWith(".gz")) {
    const data = await decompressArchiveData(source, "gzip", MAX_EXPANDED_BYTES);
    return [{ path: String(fileName).replace(/\.gz$/i, "") || "decompressed-file", size: data.byteLength, data }];
  }
  throw new Error("This nested format is not supported for inline preview. Supported formats: ZIP, TAR, TGZ, TAR.GZ and GZ.");
}

async function parseArchive(item) {
  if (!item?.dataUrl) throw new Error("Archive file data is unavailable.");
  return parseArchiveBytes(item.fileName, dataUrlToBytes(item.dataUrl));
}

function formatSize(bytes) {
  if (!Number.isFinite(bytes)) return "Unknown size";
  return bytes < 1024 ? bytes + " B" : bytes < 1024 * 1024 ? (bytes / 1024).toFixed(1) + " KB" : (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function isTextFile(path) {
  return /\.(txt|md|markdown|csv|json|xml|ya?ml|toml|ini|log|sql|html?|css|js|jsx|ts|tsx|py|java|c|cpp|h|hpp|cs|go|rs|php|rb|sh|ps1|svg|graphql|prisma|tex)$/i.test(path);
}

export default function ArchiveInputEnvironment({ item }) {
  const [archiveStack, setArchiveStack] = useState([]);
  const [selectedPath, setSelectedPath] = useState("");
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [nestedStatus, setNestedStatus] = useState("");
  const [objectUrl, setObjectUrl] = useState("");
  const [draftText, setDraftText] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editedPaths, setEditedPaths] = useState(() => new Set());

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setError("");
    setNestedStatus("");
    setArchiveStack([]);
    setSelectedPath("");
    parseArchive(item).then((result) => {
      if (!active) return;
      setArchiveStack([{ name: item.fileName || "Archive", entries: result, dirty: false }]);
      setSelectedPath(result.find((entry) => !entry.error)?.path || result[0]?.path || "");
      setStatus("ready");
    }).catch((reason) => {
      if (!active) return;
      setError(reason?.message || "Unable to read this archive.");
      setStatus("error");
    });
    return () => { active = false; };
  }, [item]);

  const currentArchive = archiveStack[archiveStack.length - 1];
  const entries = currentArchive?.entries || [];
  const selected = useMemo(() => entries.find((entry) => entry.path === selectedPath), [entries, selectedPath]);
  const depth = Math.max(0, archiveStack.length - 1);

  useEffect(() => {
    setDraftText(selected?.data && isTextFile(selected.path) ? new TextDecoder("utf-8", { fatal: false }).decode(selected.data) : "");
    setIsEditing(false);
  }, [selected?.path, selected?.data]);

  useEffect(() => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (!selected?.data) { setObjectUrl(""); return undefined; }
    const extension = selected.path.split(".").pop()?.toLowerCase();
    const mime = extension === "png" ? "image/png" : extension === "jpg" || extension === "jpeg" ? "image/jpeg" : extension === "gif" ? "image/gif" : extension === "webp" ? "image/webp" : extension === "svg" ? "image/svg+xml" : "application/octet-stream";
    const url = URL.createObjectURL(new Blob([selected.data], { type: mime }));
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selected]);

  function saveTextEntry() {
    if (!selected?.data || !isTextFile(selected.path)) return;
    const data = new TextEncoder().encode(draftText);
    setArchiveStack((current) => current.map((archive, index) => index === current.length - 1
      ? { ...archive, dirty: true, entries: archive.entries.map((entry) => entry.path === selected.path ? { ...entry, data, size: data.byteLength } : entry) }
      : archive));
    setEditedPaths((current) => new Set([...current, selected.path]));
    setIsEditing(false);
  }

  function downloadSelected() {
    if (!selected?.data) return;
    const url = URL.createObjectURL(new Blob([selected.data]));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = selected.path.split("/").pop() || "archive-file";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function downloadRebuiltArchive() {
    const validEntries = entries.filter((entry) => entry.data instanceof Uint8Array && !entry.error);
    const skippedEntries = entries.length - validEntries.length;
    if (!validEntries.length) {
      setNestedStatus("No safely readable files are available to package.");
      return;
    }
    try {
      const name = currentArchive?.name || "archive";
      const lowerName = name.toLowerCase();
      let archiveBytes;
      let downloadName;
      let mimeType;
      if (lowerName.endsWith(".zip")) {
        archiveBytes = createZip(validEntries);
        downloadName = name.replace(/\\.zip$/i, "") + "-rebuilt.zip";
        mimeType = "application/zip";
      } else if (lowerName.endsWith(".tar")) {
        archiveBytes = createTar(validEntries);
        downloadName = name.replace(/\\.tar$/i, "") + "-rebuilt.tar";
        mimeType = "application/x-tar";
      } else if (lowerName.endsWith(".tgz") || lowerName.endsWith(".tar.gz")) {
        archiveBytes = await compressArchiveData(createTar(validEntries), "gzip");
        downloadName = name.replace(/\\.(tgz|tar\\.gz)$/i, "") + "-rebuilt.tar.gz";
        mimeType = "application/gzip";
      } else if (lowerName.endsWith(".gz") && validEntries.length === 1) {
        archiveBytes = await compressArchiveData(validEntries[0].data, "gzip");
        downloadName = validEntries[0].path.replace(/\\.gz$/i, "") + "-rebuilt.gz";
        mimeType = "application/gzip";
      } else {
        archiveBytes = createZip(validEntries);
        downloadName = name.replace(/\\.(zip|tar|tgz|tar\\.gz|gz)$/i, "") + "-rebuilt.zip";
        mimeType = "application/zip";
      }
      const url = URL.createObjectURL(new Blob([archiveBytes], { type: mimeType }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = downloadName;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const formatLabel = downloadName.endsWith(".tar") ? "TAR" : downloadName.endsWith(".gz") ? "GZIP" : "ZIP";
      setNestedStatus(skippedEntries
        ? "New " + formatLabel + " downloaded. " + skippedEntries + " unsupported or unsafe entr" + (skippedEntries === 1 ? "y was" : "ies were") + " excluded."
        : "New " + formatLabel + " downloaded with all readable files.");
    } catch (reason) {
      setNestedStatus(reason?.message || "Unable to rebuild this archive.");
    }
  }

  async function openNestedArchive() {
    if (!selected?.data || !isSupportedArchive(selected.path)) return;
    if (depth >= MAX_NESTED_DEPTH) {
      setNestedStatus("Nested archive depth limit reached (maximum 2 levels).");
      return;
    }
    const totalEntries = archiveStack.reduce((total, archive) => total + archive.entries.length, 0);
    const expandedSoFar = archiveStack.reduce((total, archive) => total + archive.entries.reduce((sum, entry) => sum + (Number(entry.size) || 0), 0), 0);
    if (totalEntries >= MAX_TOTAL_ENTRIES) {
      setNestedStatus("Combined archive entry limit reached (500 entries).");
      return;
    }
    if (expandedSoFar >= MAX_EXPANDED_BYTES) {
      setNestedStatus("Combined expanded data limit reached (150 MB).");
      return;
    }
    setNestedStatus("Opening nested archive…");
    try {
      const nestedEntries = await parseArchiveBytes(selected.path, selected.data);
      const nextTotal = totalEntries + nestedEntries.length;
      const nextExpanded = expandedSoFar + nestedEntries.reduce((sum, entry) => sum + (Number(entry.size) || 0), 0);
      if (nextTotal > MAX_TOTAL_ENTRIES) throw new Error("Combined archive entry limit reached (500 entries).");
      if (nextExpanded > MAX_EXPANDED_BYTES) throw new Error("Combined expanded data limit reached (150 MB).");
      setArchiveStack((current) => [...current, { name: selected.path, entries: nestedEntries, dirty: false }]);
      setSelectedPath(nestedEntries.find((entry) => !entry.error)?.path || nestedEntries[0]?.path || "");
      setNestedStatus("");
    } catch (reason) {
      setNestedStatus(reason?.message || "Unable to open nested archive.");
    }
  }

  function goToArchive(index) {
    setArchiveStack((current) => {
      if (index >= current.length - 1) return current;
      const updated = current.map((archive) => ({ ...archive, entries: [...archive.entries] }));
      for (let childIndex = updated.length - 1; childIndex > index; childIndex -= 1) {
        const child = updated[childIndex];
        const parent = updated[childIndex - 1];
        if (!child.dirty) continue;
        const validEntries = child.entries.filter((entry) => entry.data instanceof Uint8Array && !entry.error);
        if (!validEntries.length) continue;
        try {
          const rebuiltBytes = createZip(validEntries);
          const originalPath = child.name;
          const parentEntryIndex = parent.entries.findIndex((entry) => entry.path === originalPath);
          if (parentEntryIndex < 0) continue;
          const parentEntry = parent.entries[parentEntryIndex];
          const isZipName = /\.zip$/i.test(originalPath);
          const rebuiltPath = isZipName
            ? originalPath
            : originalPath.replace(/\.(tar\.gz|tgz|tar|gz)$/i, "") + ".rebuilt.zip";
          parent.dirty = true;
          parent.entries[parentEntryIndex] = {
            ...parentEntry,
            path: rebuiltPath,
            data: rebuiltBytes,
            size: rebuiltBytes.byteLength,
            error: undefined,
          };
        } catch (reason) {
          setNestedStatus("Nested archive changes could not be packaged: " + (reason?.message || "unknown packaging error"));
          return current;
        }
      }
      return updated.slice(0, index + 1);
    });
    setSelectedPath("");
    setNestedStatus(archiveStack.slice(index + 1).some((archive) => archive.dirty)
      ? "Nested archive changes have been packaged into the parent as ZIP files."
      : "Returned to the parent archive.");
  }

  const selectedIsText = Boolean(selected?.data && isTextFile(selected.path));
  const textContent = selectedIsText ? new TextDecoder("utf-8", { fatal: false }).decode(selected.data) : "";
  const imageFile = /\.(png|jpe?g|gif|webp)$/i.test(selected?.path || "");
  const nestedArchive = isSupportedArchive(selected?.path);

  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-3">
      <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.fileName || "Archive"}</p><p className="mt-1 text-[10px] text-gray-400">Archive workspace · edit supported text files · no files extracted to disk</p></div>
      <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{entries.length} file(s)</span><button type="button" onClick={downloadRebuiltArchive} disabled={!entries.some((entry) => entry.data instanceof Uint8Array && !entry.error)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[10px] font-semibold text-white disabled:opacity-40">Download rebuilt archive</button></div>
    </header>
    {status === "loading" && <p className="p-5 text-sm text-gray-400">Reading archive contents…</p>}
    {status === "error" && <p role="alert" className="p-5 text-sm text-red-300">{error}</p>}
    {status === "ready" && <div>
      {archiveStack.length > 1 && <nav aria-label="Archive navigation" className="flex flex-wrap items-center gap-1 border-b border-gray-800 px-3 py-2 text-[11px]">
        {archiveStack.map((archive, index) => <React.Fragment key={index}>
          {index > 0 && <span className="text-gray-600">/</span>}
          <button type="button" onClick={() => goToArchive(index)} className={index === archiveStack.length - 1 ? "max-w-48 truncate font-semibold text-emerald-300" : "max-w-48 truncate text-gray-400 hover:text-white"}>{archive.name}</button>
        </React.Fragment>)}
      </nav>}
      <div className="grid min-h-[360px] md:grid-cols-[minmax(180px,0.8fr)_minmax(0,2fr)]">
        <aside className="max-h-[55vh] overflow-auto border-b border-gray-800 p-2 md:border-b-0 md:border-r">
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Archive files</p>
          {entries.map((entry, index) => <button key={entry.path + ":" + index} type="button" onClick={() => { setSelectedPath(entry.path); setNestedStatus(""); }} className={"mb-1 flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs " + (selectedPath === entry.path ? "bg-emerald-900/50 text-emerald-100" : "text-gray-300 hover:bg-gray-800")}>
            <span className="min-w-0 break-all">{entry.path}</span><span className="shrink-0 text-[10px] text-gray-500">{formatSize(entry.size)}</span>
          </button>)}
          {!entries.length && <p className="p-2 text-xs text-gray-500">No supported files found in this archive.</p>}
        </aside>
        <main className="min-w-0 p-3">
          {selected ? <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="break-all text-xs font-semibold">{selected.path}</h3><p className="mt-1 text-[10px] text-gray-500">{formatSize(selected.size)}{editedPaths.has(selected.path) ? " · edited" : ""}</p></div><div className="flex flex-wrap gap-2">
              {nestedArchive && <button type="button" onClick={openNestedArchive} disabled={!selected.data || depth >= MAX_NESTED_DEPTH} className="rounded-lg border border-emerald-800 px-3 py-1.5 text-xs text-emerald-300 disabled:opacity-40">Open archive</button>}
              {selectedIsText && !isEditing && <button type="button" onClick={() => { setDraftText(textContent); setIsEditing(true); }} className="rounded-lg border border-emerald-800 px-3 py-1.5 text-xs text-emerald-300">Edit text</button>}
              {isEditing && <><button type="button" onClick={saveTextEntry} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs text-white">Save changes</button><button type="button" onClick={() => { setDraftText(textContent); setIsEditing(false); }} className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300">Cancel</button></>}
              <button type="button" onClick={downloadSelected} disabled={!selected.data || isEditing} className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300 disabled:opacity-40">Download file</button>
            </div></div>
            {nestedStatus && <p role="status" className="mb-3 text-[11px] text-amber-300">{nestedStatus}</p>}
            {selected.error ? <p className="text-xs text-amber-300">{selected.error}</p> : nestedArchive ? <p className="rounded-lg border border-gray-800 bg-gray-900 p-4 text-xs text-gray-400">Nested archive detected. Open it to browse its contents without extracting files to disk.</p> : selectedIsText ? (isEditing ? <textarea aria-label={"Edit " + selected.path} value={draftText} onChange={(event) => setDraftText(event.target.value)} spellCheck={false} className="min-h-[48vh] w-full resize-y rounded-lg border border-gray-700 bg-gray-900 p-3 font-mono text-xs leading-5 text-gray-100 focus:border-emerald-600 focus:outline-none" /> : <pre className="max-h-[48vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900 p-3 font-mono text-xs leading-5 text-gray-200">{textContent}</pre>) : imageFile && objectUrl ? <img src={objectUrl} alt={selected.path} className="max-h-[48vh] max-w-full rounded-lg object-contain" /> : <div className="rounded-lg border border-gray-800 bg-gray-900 p-4 text-xs text-gray-400">This file is available to download. Inline preview is supported for common text and image files.</div>}
          </> : <p className="p-5 text-xs text-gray-500">Select a file to preview its contents.</p>}
        </main>
      </div>
    </div>}
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Safety limits: 100 MB per archive, 150 MB expanded data, 500 combined entries, 2 nested levels. Supported text entries can be edited and downloaded. A rebuilt archive uses ZIP, TAR or GZIP packaging where supported; unsupported or unsafe entries are excluded and reported. The original archive is unchanged. Unsafe paths and encrypted entries are not opened.</footer>
  </section>;
}
