import React, { useEffect, useMemo, useState } from "react";
import { parseTar, parseZip, safePath, decompressArchiveData } from "./archiveParser.js";

const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 150 * 1024 * 1024;
const MAX_ENTRIES = 500;

function dataUrlToBytes(dataUrl) {
  const payload = String(dataUrl || "").split(",")[1] || "";
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function safePath(path) {
  const normalized = String(path || "").split(String.fromCharCode(92)).join("/").replace(/^\.\//, "");
  if (!normalized || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) return false;
  return !normalized.split("/").some((part) => part === ".." || part === "");
}

async function parseArchive(item) {
  if (!item?.dataUrl) throw new Error("Archive file data is unavailable.");
  const source = dataUrlToBytes(item.dataUrl);
  if (source.byteLength > MAX_ARCHIVE_BYTES) throw new Error("Archive exceeds the 100 MB upload preview limit.");
  const name = String(item.fileName || "").toLowerCase();
  if (name.endsWith(".zip")) return parseZip(source);
  if (name.endsWith(".tar")) return parseTar(source);
  if (name.endsWith(".tgz") || name.endsWith(".tar.gz")) return parseTar(await decompressArchiveData(source, "gzip", MAX_EXPANDED_BYTES));
  if (name.endsWith(".gz")) {
    const data = await decompressArchiveData(source, "gzip", MAX_EXPANDED_BYTES);
    return [{ path: item.fileName.replace(/\.gz$/i, "") || "decompressed-file", size: data.byteLength, data }];
  }
  throw new Error("Unsupported archive format.");
}

function formatSize(bytes) {
  if (!Number.isFinite(bytes)) return "Unknown size";
  return bytes < 1024 ? bytes + " B" : bytes < 1024 * 1024 ? (bytes / 1024).toFixed(1) + " KB" : (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function isTextFile(path) {
  return /\.(txt|md|markdown|csv|json|xml|ya?ml|toml|ini|log|sql|html?|css|js|jsx|ts|tsx|py|java|c|cpp|h|hpp|cs|go|rs|php|rb|sh|ps1|svg|graphql|prisma|tex)$/i.test(path);
}

export default function ArchiveInputEnvironment({ item }) {
  const [entries, setEntries] = useState([]);
  const [selectedPath, setSelectedPath] = useState("");
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [objectUrl, setObjectUrl] = useState("");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setError("");
    setEntries([]);
    setSelectedPath("");
    parseArchive(item).then((result) => {
      if (!active) return;
      setEntries(result);
      setSelectedPath(result.find((entry) => !entry.error)?.path || result[0]?.path || "");
      setStatus("ready");
    }).catch((reason) => {
      if (!active) return;
      setError(reason?.message || "Unable to read this archive.");
      setStatus("error");
    });
    return () => { active = false; };
  }, [item]);

  const selected = useMemo(() => entries.find((entry) => entry.path === selectedPath), [entries, selectedPath]);
  useEffect(() => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (!selected?.data) { setObjectUrl(""); return undefined; }
    const extension = selected.path.split(".").pop()?.toLowerCase();
    const mime = extension === "png" ? "image/png" : extension === "jpg" || extension === "jpeg" ? "image/jpeg" : extension === "gif" ? "image/gif" : extension === "webp" ? "image/webp" : extension === "svg" ? "image/svg+xml" : "application/octet-stream";
    const url = URL.createObjectURL(new Blob([selected.data], { type: mime }));
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selected]);

  function downloadSelected() {
    if (!selected?.data) return;
    const url = URL.createObjectURL(new Blob([selected.data]));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = selected.path.split("/").pop() || "archive-file";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const textContent = selected?.data && isTextFile(selected.path) ? new TextDecoder("utf-8", { fatal: false }).decode(selected.data) : "";
  const imageFile = /\.(png|jpe?g|gif|webp)$/i.test(selected?.path || "");
  const nestedArchive = /\.(zip|tar|tgz|gz|7z|rar)$/i.test(selected?.path || "");

  return <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-950 text-gray-100">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 p-3">
      <div className="min-w-0"><p className="truncate text-sm font-semibold">{item.fileName || "Archive"}</p><p className="mt-1 text-[10px] text-gray-400">Archive viewer · read-only · no files extracted to disk</p></div>
      <span className="rounded-full border border-gray-700 px-2 py-1 text-[10px] text-gray-300">{entries.length} file(s)</span>
    </header>
    {status === "loading" && <p className="p-5 text-sm text-gray-400">Reading archive contents…</p>}
    {status === "error" && <p role="alert" className="p-5 text-sm text-red-300">{error}</p>}
    {status === "ready" && <div className="grid min-h-[360px] md:grid-cols-[minmax(180px,0.8fr)_minmax(0,2fr)]">
      <aside className="max-h-[55vh] overflow-auto border-b border-gray-800 p-2 md:border-b-0 md:border-r">
        <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Archive files</p>
        {entries.map((entry, index) => <button key={entry.path + ":" + index} type="button" onClick={() => setSelectedPath(entry.path)} className={"mb-1 flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs " + (selectedPath === entry.path ? "bg-emerald-900/50 text-emerald-100" : "text-gray-300 hover:bg-gray-800")}>
          <span className="min-w-0 break-all">{entry.path}</span><span className="shrink-0 text-[10px] text-gray-500">{formatSize(entry.size)}</span>
        </button>)}
        {!entries.length && <p className="p-2 text-xs text-gray-500">No supported files found in this archive.</p>}
      </aside>
      <main className="min-w-0 p-3">
        {selected ? <>
          {nestedArchive && <p className="mb-3 rounded-lg border border-amber-900/60 bg-amber-950/30 p-2 text-[11px] text-amber-200">Nested archive detected. Automatic recursive extraction is disabled; download it to inspect separately.</p>}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="break-all text-xs font-semibold">{selected.path}</h3><p className="mt-1 text-[10px] text-gray-500">{formatSize(selected.size)}</p></div><button type="button" onClick={downloadSelected} disabled={!selected.data} className="rounded-lg border border-emerald-800 px-3 py-1.5 text-xs text-emerald-300 disabled:opacity-40">Download file</button></div>
          {selected.error ? <p className="text-xs text-amber-300">{selected.error}</p> : textContent ? <pre className="max-h-[48vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900 p-3 font-mono text-xs leading-5 text-gray-200">{textContent}</pre> : imageFile && objectUrl ? <img src={objectUrl} alt={selected.path} className="max-h-[48vh] max-w-full rounded-lg object-contain" /> : <div className="rounded-lg border border-gray-800 bg-gray-900 p-4 text-xs text-gray-400">This file is available to download. Inline preview is supported for common text and image files.</div>}
        </> : <p className="p-5 text-xs text-gray-500">Select a file to preview its contents.</p>}
      </main>
    </div>}
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Safety limits: 100 MB archive, 150 MB expanded data, 500 entries. Unsafe paths and encrypted entries are not opened.</footer>
  </section>;
}
