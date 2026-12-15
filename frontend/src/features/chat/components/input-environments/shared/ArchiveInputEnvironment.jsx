import React, { useEffect, useMemo, useState } from "react";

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

function readU16(view, offset) { return view.getUint16(offset, true); }
function readU32(view, offset) { return view.getUint32(offset, true); }

async function decompress(bytes, format, maxOutput = MAX_EXPANDED_BYTES) {
  if (typeof DecompressionStream === "undefined") throw new Error("This browser does not support archive decompression.");
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxOutput) {
        await reader.cancel();
        throw new Error("Decompressed data exceeds the " + formatSize(maxOutput) + " safety limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
  return output;
}

function decodeZipName(bytes, utf8) {
  if (utf8) return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  let result = "";
  for (const byte of bytes) result += String.fromCharCode(byte);
  return result;
}

async function parseZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset -= 1) {
    if (offset + 22 <= bytes.length && readU32(view, offset) === 0x06054b50) {
      const commentLength = readU16(view, offset + 20);
      if (offset + 22 + commentLength === bytes.length) { eocd = offset; break; }
    }
  }
  if (eocd < 0) throw new Error("ZIP directory record was not found or is malformed. ZIP64 archives are not supported.");
  const diskNumber = readU16(view, eocd + 4);
  const directoryDisk = readU16(view, eocd + 6);
  const diskCount = readU16(view, eocd + 8);
  const count = readU16(view, eocd + 10);
  const directorySize = readU32(view, eocd + 12);
  const directoryOffset = readU32(view, eocd + 16);
  const directoryEnd = directoryOffset + directorySize;
  if (diskNumber || directoryDisk || diskCount !== count) throw new Error("Multi-disk ZIP archives are not supported.");
  if (count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) throw new Error("ZIP64 archives are not supported.");
  if (count > MAX_ENTRIES) throw new Error("This archive contains too many entries (limit: 500).");
  if (directoryEnd > eocd || directoryOffset > bytes.length) throw new Error("ZIP central directory is malformed.");
  const entries = [];
  const seenPaths = new Set();
  let cursor = directoryOffset;
  let expandedTotal = 0;
  let compressedTotal = 0;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > directoryEnd || readU32(view, cursor) !== 0x02014b50) throw new Error("ZIP central directory entry is truncated or invalid.");
    const flags = readU16(view, cursor + 8);
    const method = readU16(view, cursor + 10);
    const compressedSize = readU32(view, cursor + 20);
    const expandedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const localOffset = readU32(view, cursor + 42);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > directoryEnd) throw new Error("ZIP central directory record exceeds its declared boundary.");
    const name = decodeZipName(bytes.subarray(cursor + 46, cursor + 46 + nameLength), Boolean(flags & 0x800));
    cursor = recordEnd;
    if (!safePath(name) || name.endsWith("/")) continue;
    if (seenPaths.has(name)) {
      entries.push({ path: name, size: expandedSize, error: "Duplicate archive path; ambiguous entry was skipped." });
      continue;
    }
    seenPaths.add(name);
    if (compressedSize === 0xffffffff || expandedSize === 0xffffffff || localOffset === 0xffffffff) {
      entries.push({ path: name, size: expandedSize, error: "ZIP64 entry is not supported." });
      continue;
    }
    if (flags & 1) { entries.push({ path: name, size: expandedSize, error: "Encrypted ZIP entries are not supported." }); continue; }
    if (flags & 0x40) { entries.push({ path: name, size: expandedSize, error: "Strongly encrypted ZIP entries are not supported." }); continue; }
    expandedTotal += expandedSize;
    compressedTotal += compressedSize;
    if (expandedSize > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (compressedTotal > MAX_ARCHIVE_BYTES) throw new Error("Total compressed entry data exceeds the archive safety limit.");
    if (localOffset + 30 > directoryOffset || readU32(view, localOffset) !== 0x04034b50) {
      entries.push({ path: name, size: expandedSize, error: "Invalid local file record." });
      continue;
    }
    const localNameLength = readU16(view, localOffset + 26);
    const localExtraLength = readU16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    const localName = decodeZipName(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength), Boolean(flags & 0x800));
    if (localName !== name || dataEnd > directoryOffset || dataEnd < dataStart) {
      entries.push({ path: name, size: expandedSize, error: "ZIP entry boundaries or local filename are invalid." });
      continue;
    }
    entries.push({ path: name, size: expandedSize, method, compressed: bytes.subarray(dataStart, dataEnd) });
  }
  if (cursor !== directoryEnd) throw new Error("ZIP central directory size does not match its entries.");
  return Promise.all(entries.map(async (entry) => {
    if (entry.error) return entry;
    try {
      let data;
      if (entry.method === 0) data = entry.compressed;
      else if (entry.method === 8) data = await decompress(entry.compressed, "deflate-raw", entry.size);
      else return { ...entry, error: "Unsupported ZIP compression method: " + entry.method };
      if (data.byteLength !== entry.size) return { ...entry, error: "Expanded size does not match the ZIP directory record." };
      return { ...entry, data };
    } catch (error) { return { ...entry, error: error?.message || "Unable to decompress this entry." }; }
  }));
}
function readNullTerminated(bytes) {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end < 0 ? bytes : bytes.subarray(0, end));
}

function parseTar(bytes) {
  const entries = [];
  let offset = 0;
  let expandedTotal = 0;
  while (offset + 512 <= bytes.length && entries.length < MAX_ENTRIES) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const checksumField = readNullTerminated(header.subarray(148, 156)).trim();
    const storedChecksum = Number.parseInt(checksumField, 8);
    let calculatedChecksum = 0;
    for (let index = 0; index < 512; index += 1) calculatedChecksum += index >= 148 && index < 156 ? 32 : header[index];
    if (!Number.isFinite(storedChecksum) || storedChecksum !== calculatedChecksum) throw new Error("TAR header checksum is invalid; the archive may be damaged.");
    const name = readNullTerminated(header.subarray(0, 100));
    const prefix = readNullTerminated(header.subarray(345, 500));
    const path = prefix ? prefix + "/" + name : name;
    const sizeText = readNullTerminated(header.subarray(124, 136)).trim();
    if (!/^[0-7]+$/.test(sizeText)) throw new Error("TAR entry has an invalid size field.");
    const size = Number.parseInt(sizeText, 8);
    const type = String.fromCharCode(header[156] || 48);
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const nextOffset = dataStart + Math.ceil(size / 512) * 512;
    if (!Number.isSafeInteger(size) || size < 0 || dataEnd > bytes.length || nextOffset > bytes.length) {
      entries.push({ path: path || "invalid-entry-" + entries.length, size, error: "TAR entry is truncated or has an invalid size." });
      break;
    }
    if (type === "5" || path.endsWith("/")) { offset = nextOffset; continue; }
    if (!safePath(path)) {
      entries.push({ path: path || "unsafe-entry-" + entries.length, size, error: "Unsafe archive path was rejected." });
      offset = nextOffset;
      continue;
    }
    if (type !== "0" && type !== String.fromCharCode(0) && type !== "7") {
      entries.push({ path, size, error: "TAR links, metadata extensions and special entries are not opened for safety." });
      offset = nextOffset;
      continue;
    }
    expandedTotal += size;
    if (size > MAX_EXPANDED_BYTES || expandedTotal > MAX_EXPANDED_BYTES) throw new Error("Expanded archive size exceeds the 150 MB safety limit.");
    if (entries.some((entry) => entry.path === path)) {
      entries.push({ path, size, error: "Duplicate TAR path; ambiguous entry was skipped." });
    } else {
      entries.push({ path, size, data: bytes.slice(dataStart, dataEnd) });
    }
    offset = nextOffset;
  }
  if (entries.length >= MAX_ENTRIES) throw new Error("Archive entry limit reached (500 files).");
  return entries;
}
async function parseArchive(item) {
  if (!item?.dataUrl) throw new Error("Archive file data is unavailable.");
  const source = dataUrlToBytes(item.dataUrl);
  if (source.byteLength > MAX_ARCHIVE_BYTES) throw new Error("Archive exceeds the 100 MB upload preview limit.");
  const name = String(item.fileName || "").toLowerCase();
  if (name.endsWith(".zip")) return parseZip(source);
  if (name.endsWith(".tar")) return parseTar(source);
  if (name.endsWith(".tgz") || name.endsWith(".tar.gz")) return parseTar(await decompress(source, "gzip"));
  if (name.endsWith(".gz")) {
    const data = await decompress(source, "gzip");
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
        {entries.map((entry) => <button key={entry.path} type="button" onClick={() => setSelectedPath(entry.path)} className={"mb-1 flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs " + (selectedPath === entry.path ? "bg-emerald-900/50 text-emerald-100" : "text-gray-300 hover:bg-gray-800")}>
          <span className="min-w-0 break-all">{entry.path}</span><span className="shrink-0 text-[10px] text-gray-500">{formatSize(entry.size)}</span>
        </button>)}
        {!entries.length && <p className="p-2 text-xs text-gray-500">No supported files found in this archive.</p>}
      </aside>
      <main className="min-w-0 p-3">
        {selected ? <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="break-all text-xs font-semibold">{selected.path}</h3><p className="mt-1 text-[10px] text-gray-500">{formatSize(selected.size)}</p></div><button type="button" onClick={downloadSelected} disabled={!selected.data} className="rounded-lg border border-emerald-800 px-3 py-1.5 text-xs text-emerald-300 disabled:opacity-40">Download file</button></div>
          {selected.error ? <p className="text-xs text-amber-300">{selected.error}</p> : textContent ? <pre className="max-h-[48vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-900 p-3 font-mono text-xs leading-5 text-gray-200">{textContent}</pre> : imageFile && objectUrl ? <img src={objectUrl} alt={selected.path} className="max-h-[48vh] max-w-full rounded-lg object-contain" /> : <div className="rounded-lg border border-gray-800 bg-gray-900 p-4 text-xs text-gray-400">This file is available to download. Inline preview is supported for common text and image files.</div>}
        </> : <p className="p-5 text-xs text-gray-500">Select a file to preview its contents.</p>}
      </main>
    </div>}
    <footer className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Safety limits: 100 MB archive, 150 MB expanded data, 500 entries. Unsafe paths and encrypted entries are not opened.</footer>
  </section>;
}
