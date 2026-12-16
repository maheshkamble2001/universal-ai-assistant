import React, { useEffect, useMemo, useState } from "react";

function parseCsv(source) {
  const rows = [];
  let row = [], cell = "", quoted = false, malformed = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"' && quoted && source[i + 1] === '"') { cell += '"'; i += 1; }
    else if (ch === '"') {
      if (!quoted && cell.length) malformed = true;
      quoted = !quoted;
    } else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (quoted) malformed = true;
  if (cell.length || row.length || !rows.length) { row.push(cell); rows.push(row); }
  const width = Math.max(1, ...rows.map((entry) => entry.length));
  return { rows: rows.map((entry) => [...entry, ...Array(Math.max(0, width - entry.length)).fill("")]), malformed };
}

function serializeCsv(rows) {
  return rows.map((row) => row.map((value) => {
    const cell = String(value ?? "");
    return /[",\r\n]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell;
  }).join(",")).join("\r\n");
}

function createDataUrl(source) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare CSV file."));
    reader.onerror = () => reject(new Error("Unable to prepare CSV file."));
    reader.readAsDataURL(new Blob([source], { type: "text/csv;charset=utf-8" }));
  });
}

export default function CsvInputEnvironment({ item, source, onReplace }) {
  const parsed = useMemo(() => parseCsv(source || ""), [source]);
  const [rows, setRows] = useState(parsed.rows);
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pageSize = 50;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const editedCsv = useMemo(() => serializeCsv(rows), [rows]);
  const changed = editedCsv !== (source || "");
  const validationMessage = parsed.malformed ? "Input contains an unclosed or misplaced quote; check the original CSV before saving." : "CSV structure parsed";
  useEffect(() => { setRows(parsed.rows); setPage(0); setError(""); }, [item, source]);

  function updateCell(rowIndex, columnIndex, value) {
    setRows((current) => current.map((row, index) => index === rowIndex ? row.map((cell, col) => col === columnIndex ? value : cell) : row));
  }
  function addRow() {
    setRows((current) => [...current, Array(Math.max(1, ...current.map((row) => row.length))).fill("")]);
    setPage(Math.floor(rows.length / pageSize));
  }
  function addColumn() { setRows((current) => current.map((row) => [...row, ""])); }
  function deleteLastRow() { if (rows.length > 1) setRows((current) => current.slice(0, -1)); }
  function deleteLastColumn() { if (Math.max(...rows.map((row) => row.length)) > 1) setRows((current) => current.map((row) => row.slice(0, -1))); }

  async function saveChanges() {
    if (!onReplace || parsed.malformed) return;
    setSaving(true); setError("");
    try {
      const blob = new Blob([editedCsv], { type: "text/csv;charset=utf-8" });
      const dataUrl = await createDataUrl(editedCsv);
      onReplace({ ...item, dataUrl, textContent: editedCsv, mimeType: "text/csv", sizeBytes: blob.size, edited: true });
    } catch (saveError) { setError(saveError?.message || "Unable to save CSV changes."); }
    finally { setSaving(false); }
  }

  const start = page * pageSize;
  const visibleRows = rows.slice(start, start + pageSize);
  const columnCount = Math.max(1, ...rows.map((row) => row.length));
  return <section className="overflow-hidden rounded-xl border border-gray-700">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-800 bg-gray-900 p-3">
      <div>
        <p className="text-xs font-semibold text-gray-100">{item.fileName} · CSV editor</p>
        <p className="mt-1 text-[11px] text-gray-400">{rows.length} rows · {columnCount} columns · {new Blob([editedCsv]).size.toLocaleString()} bytes</p>
      </div>
      <span className={parsed.malformed ? "text-[11px] text-amber-300" : "text-[11px] text-emerald-300"}>{validationMessage}</span>
    </header>
    <div className="flex flex-wrap gap-2 border-b border-gray-800 p-2">
      <button type="button" onClick={addRow} className="rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-200">+ Add row</button>
      <button type="button" onClick={addColumn} className="rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-200">+ Add column</button>
      <button type="button" onClick={deleteLastRow} disabled={rows.length <= 1} className="rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300 disabled:opacity-40">Delete last row</button>
      <button type="button" onClick={deleteLastColumn} disabled={columnCount <= 1} className="rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300 disabled:opacity-40">Delete last column</button>
      <button type="button" onClick={() => setRows(parsed.rows)} disabled={!changed} className="ml-auto rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300 disabled:opacity-40">Reset edits</button>
    </div>
    <div className="max-h-[60vh] overflow-auto">
      <table className="min-w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 bg-gray-900"><tr><th className="border border-gray-800 px-2 py-2 text-gray-500">#</th>{Array.from({ length: columnCount }, (_, col) => <th key={col} className="border border-gray-800 px-2 py-2 text-gray-300">Column {col + 1}</th>)}</tr></thead>
        <tbody>{visibleRows.map((row, offset) => {
          const rowIndex = start + offset;
          return <tr key={rowIndex} className="text-gray-200"><th className="border border-gray-800 bg-gray-900/60 px-2 text-gray-500">{rowIndex + 1}</th>{Array.from({ length: columnCount }, (_, col) => <td key={col} className="min-w-36 border border-gray-800 p-1"><input aria-label={"Row " + (rowIndex + 1) + ", column " + (col + 1)} value={row[col] ?? ""} onChange={(event) => updateCell(rowIndex, col, event.target.value)} className="w-full rounded bg-transparent px-2 py-1.5 text-xs text-gray-100 outline-none focus:bg-gray-800 focus:ring-1 focus:ring-sky-600" /></td>)}</tr>;
        })}</tbody>
      </table>
    </div>
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-800 bg-gray-900/60 p-2">
      <span className="text-[11px] text-gray-500">Showing {rows.length ? start + 1 : 0}–{Math.min(start + pageSize, rows.length)} of {rows.length} rows</span>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0} className="rounded border border-gray-700 px-2 py-1 text-xs text-gray-300 disabled:opacity-40">Previous</button>
        <span className="text-xs text-gray-400">{page + 1}/{pageCount}</span>
        <button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={page >= pageCount - 1} className="rounded border border-gray-700 px-2 py-1 text-xs text-gray-300 disabled:opacity-40">Next</button>
      </div>
    </footer>
    {error && <p role="alert" className="p-2 text-xs text-red-300">{error}</p>}
    <div className="flex justify-end border-t border-gray-800 p-3">
      <button type="button" onClick={() => void saveChanges()} disabled={!onReplace || !changed || saving || parsed.malformed} className="rounded-lg bg-primary text-primary-foreground px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{saving ? "Saving…" : "Save changes to input"}</button>
    </div>
  </section>;
}
