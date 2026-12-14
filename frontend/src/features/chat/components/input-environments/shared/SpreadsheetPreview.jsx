import React, { useEffect, useState } from "react";

const MAX_ROWS = 100;
const MAX_COLUMNS = 20;
const decoder = new TextDecoder("utf-8");

const MAX_WORKBOOK_BYTES = 50 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 5000;
const MAX_XML_ENTRY_BYTES = 25 * 1024 * 1024;

function dataUrlBytes(dataUrl) {
  const payload = String(dataUrl || "").split(",", 2)[1];
  if (!payload) throw new Error("Workbook data is missing.");
  if (payload.length > Math.ceil(MAX_WORKBOOK_BYTES * 4 / 3) + 8) {
    throw new Error("Workbook exceeds the 50 MB preview limit.");
  }
  const binary = atob(payload);
  if (binary.length > MAX_WORKBOOK_BYTES) throw new Error("Workbook exceeds the 50 MB preview limit.");
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function findEndOfCentralDirectory(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = Math.max(0, bytes.length - 65557);
  for (let offset = bytes.length - 22; offset >= start; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) return offset;
  }
  throw new Error("This workbook is not a supported ZIP-based spreadsheet.");
}

export async function unzipEntry(bytes, wantedName) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endOffset = findEndOfCentralDirectory(bytes);
  const entryCount = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  const centralEnd = centralOffset + centralSize;
  if (entryCount > MAX_ZIP_ENTRIES || centralEnd > endOffset || centralOffset > bytes.length) {
    throw new Error("Workbook ZIP directory exceeds supported limits or is malformed.");
  }
  let cursor = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > centralEnd || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error("Workbook directory is malformed.");
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > centralEnd) throw new Error("Workbook directory entry is truncated.");
    const entryName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (entryName === wantedName) {
      if (flags & 0x0001) throw new Error("Encrypted workbook entries are not supported.");
      if (uncompressedSize > MAX_XML_ENTRY_BYTES || compressedSize > bytes.length) {
        throw new Error("Workbook XML entry exceeds the supported size limit.");
      }
      if (localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
        throw new Error("Workbook entry is malformed.");
      }
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const localNameStart = localOffset + 30;
      const dataStart = localNameStart + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      const localName = decoder.decode(bytes.subarray(localNameStart, localNameStart + localNameLength));
      if (localName !== entryName || dataEnd > centralOffset || dataEnd < dataStart) {
        throw new Error("Workbook entry boundaries are invalid.");
      }
      const compressed = bytes.subarray(dataStart, dataEnd);
      let output;
      if (method === 0) {
        if (compressedSize !== uncompressedSize) throw new Error("Workbook entry size is inconsistent.");
        output = compressed;
      } else if (method === 8 && typeof DecompressionStream !== "undefined") {
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        const reader = stream.getReader();
        const chunks = [];
        let total = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_XML_ENTRY_BYTES || total > uncompressedSize) {
              await reader.cancel();
              throw new Error("Decompressed workbook entry exceeds its declared size limit.");
            }
            chunks.push(value);
          }
        } finally {
          reader.releaseLock();
        }
        if (total !== uncompressedSize) throw new Error("Decompressed workbook entry size is inconsistent.");
        output = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
      } else {
        throw new Error("This browser cannot decompress this workbook format.");
      }
      if (crc32(output) !== expectedCrc) throw new Error("Workbook entry failed its integrity check.");
      return output;
    }
    cursor = recordEnd;
  }
  return null;
}

export function xmlDocument(bytes) {
  const xml = new DOMParser().parseFromString(decoder.decode(bytes), "application/xml");
  if (xml.querySelector("parsererror")) throw new Error("Workbook XML is invalid.");
  return xml;
}

function textOf(node) {
  return Array.from(node?.getElementsByTagNameNS("*", "t") || []).map((part) => part.textContent || "").join("");
}

function columnIndex(reference) {
  const letters = String(reference || "").match(/^[A-Z]+/i)?.[0]?.toUpperCase() || "A";
  let result = 0;
  for (const letter of letters) result = result * 26 + letter.charCodeAt(0) - 64;
  return Math.max(0, result - 1);
}

function normalizePath(path) {
  const parts = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

export async function parseXlsx(bytes) {
  const workbookBytes = await unzipEntry(bytes, "xl/workbook.xml");
  if (!workbookBytes) throw new Error("No Excel workbook information was found.");
  const workbook = xmlDocument(workbookBytes);
  const sheetNodes = Array.from(workbook.getElementsByTagNameNS("*", "sheet")).slice(0, 50);
  if (!sheetNodes.length) throw new Error("No worksheet was found in this workbook.");
  const relBytes = await unzipEntry(bytes, "xl/_rels/workbook.xml.rels");
  if (!relBytes) throw new Error("Workbook sheet references are missing.");
  const rels = xmlDocument(relBytes);
  const sharedBytes = await unzipEntry(bytes, "xl/sharedStrings.xml");
  const sharedStrings = sharedBytes ? Array.from(xmlDocument(sharedBytes).getElementsByTagNameNS("*", "si")).map(textOf) : [];
  const sheets = [];
  for (const [sheetIndex, sheetNode] of sheetNodes.entries()) {
    const relationshipId = sheetNode.getAttribute("r:id") || sheetNode.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const relation = Array.from(rels.getElementsByTagNameNS("*", "Relationship")).find((node) => node.getAttribute("Id") === relationshipId);
    if (!relation) continue;
    const target = relation.getAttribute("Target") || "";
    const sheetPath = normalizePath(target.startsWith("/") ? target.slice(1) : "xl/" + target);
    const sheetBytes = await unzipEntry(bytes, sheetPath);
    if (!sheetBytes) continue;
    const sheet = xmlDocument(sheetBytes);
    const rows = [];
    for (const rowNode of Array.from(sheet.getElementsByTagNameNS("*", "row")).slice(0, MAX_ROWS)) {
      const cells = [];
      for (const cellNode of Array.from(rowNode.children).filter((node) => node.localName === "c")) {
        const index = columnIndex(cellNode.getAttribute("r"));
        if (index >= MAX_COLUMNS) continue;
        const type = cellNode.getAttribute("t");
        const valueNode = Array.from(cellNode.children).find((node) => node.localName === "v");
        let value = type === "inlineStr" ? textOf(cellNode) : valueNode?.textContent || "";
        if (type === "s") value = sharedStrings[Number(value)] ?? value;
        if (type === "b") value = value === "1" ? "TRUE" : "FALSE";
        cells[index] = value;
      }
      rows.push(Array.from({ length: Math.min(MAX_COLUMNS, Math.max(cells.length, 1)) }, (_, index) => cells[index] ?? ""));
    }
    sheets.push({ sheetName: sheetNode.getAttribute("name") || "Sheet " + (sheetIndex + 1), rows });
  }
  return { sheets };
}

export async function parseOds(bytes) {
  const contentBytes = await unzipEntry(bytes, "content.xml");
  if (!contentBytes) throw new Error("ODS content.xml was not found.");
  const document = xmlDocument(contentBytes);
  const tables = Array.from(document.getElementsByTagNameNS("*", "table"));
  if (!tables.length) throw new Error("No sheets were found in this ODS workbook.");
  const sheets = tables.slice(0, 50).map((table, sheetIndex) => {
    const rows = [];
    for (const rowNode of Array.from(table.children).filter((node) => node.localName === "table-row")) {
      const row = [];
      for (const cellNode of Array.from(rowNode.children).filter((node) => ["table-cell", "covered-table-cell"].includes(node.localName))) {
        const repeat = Math.min(Number(cellNode.getAttributeNS("urn:oasis:names:tc:opendocument:xmlns:table:1.0", "number-columns-repeated") || cellNode.getAttribute("table:number-columns-repeated") || 1), MAX_COLUMNS);
        const paragraph = Array.from(cellNode.getElementsByTagNameNS("*", "p")).map((node) => node.textContent || "").join("\n");
        const value = cellNode.getAttribute("office:value") || cellNode.getAttribute("office:string-value") || paragraph;
        for (let count = 0; count < repeat && row.length < MAX_COLUMNS; count += 1) row.push(value);
      }
      const repeatedRows = Math.min(Number(rowNode.getAttribute("table:number-rows-repeated") || 1), MAX_ROWS - rows.length);
      for (let count = 0; count < repeatedRows && rows.length < MAX_ROWS; count += 1) rows.push(row.slice());
      if (rows.length >= MAX_ROWS) break;
    }
    return { sheetName: table.getAttribute("table:name") || "Sheet " + (sheetIndex + 1), rows };
  });
  return { sheets };
}

function xmlEscape(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZip(entries) {
  const encoder = new TextEncoder();
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const data = encoder.encode(entry.content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true); local.set(name, 30); local.set(data, 30 + name.length);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); central.set(name, 46);
    localParts.push(local); centralParts.push(central); offset += local.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return new Blob([...localParts, ...centralParts, end], { type: "application/vnd.oasis.opendocument.spreadsheet" });
}

function createOdsBlob(sheets) {
  const tableXml = sheets.map((sheet) => {
    const rows = sheet.rows.map((row) => "<table:table-row>" + row.map((value) =>
      '<table:table-cell office:value-type="string"><text:p>' + xmlEscape(value) + "</text:p></table:table-cell>"
    ).join("") + "</table:table-row>").join("");
    return '<table:table table:name="' + xmlEscape(sheet.sheetName) + '">' + rows + "</table:table>";
  }).join("");
  const content = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.3"><office:body><office:spreadsheet>' +
    tableXml + "</office:spreadsheet></office:body></office:document-content>";
  const manifest = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3">' +
    '<manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/>' +
    '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>';
  return createStoredZip([
    { name: "mimetype", content: "application/vnd.oasis.opendocument.spreadsheet" },
    { name: "content.xml", content },
    { name: "META-INF/manifest.xml", content: manifest },
  ]);
}

export default function SpreadsheetPreview({ item, onReplace }) {
  const [sheets, setSheets] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [selectedCell, setSelectedCell] = useState(null);
  const [rowStart, setRowStart] = useState(1);
  const [editValue, setEditValue] = useState("");
  const [edited, setEdited] = useState(false);
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const [sheetNameDraft, setSheetNameDraft] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setSheets([]); setEdited(false); setHistory([]); setFuture([]);
    setActiveSheetIndex(0); setSelectedCell(null); setRowStart(1);
    (async () => {
      try {
        const bytes = dataUrlBytes(item?.dataUrl);
        const parsed = /\.ods$/i.test(item?.fileName || "") ? await parseOds(bytes) : await parseXlsx(bytes);
        if (active) setSheets(parsed.sheets);
      } catch (cause) {
        if (active) setError(cause?.message || "Unable to preview this workbook.");
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [item?.dataUrl, item?.fileName]);

  const activeSheet = sheets[activeSheetIndex];
  const rows = activeSheet?.rows || [];
  const columnLabel = (index) => {
    let value = index + 1, label = "";
    while (value > 0) { const remainder = (value - 1) % 26; label = String.fromCharCode(65 + remainder) + label; value = Math.floor((value - 1) / 26); }
    return label;
  };
  const visibleRows = rows.slice(rowStart - 1, rowStart - 1 + 50);

  function commitSheets(updater) {
    const next = updater(sheets);
    if (next === sheets) return;
    setHistory((previous) => [...previous.slice(-49), sheets]);
    setFuture([]);
    setSheets(next);
    setEdited(true);
  }

  function undoEdit() {
    if (!history.length) return;
    const restored = history[history.length - 1];
    setFuture((previous) => [...previous, sheets].slice(-50));
    setSheets(restored);
    setHistory(history.slice(0, -1));
    setEdited(true);
    setSelectedCell(null);
  }

  function redoEdit() {
    if (!future.length) return;
    const restored = future[future.length - 1];
    setHistory((previous) => [...previous, sheets].slice(-50));
    setSheets(restored);
    setFuture(future.slice(0, -1));
    setEdited(true);
    setSelectedCell(null);
  }

  function addSheet() {
    if (sheets.length >= 50) return;
    let number = sheets.length + 1;
    let name = "Sheet " + number;
    while (sheets.some((sheet) => sheet.sheetName.toLowerCase() === name.toLowerCase())) name = "Sheet " + (++number);
    commitSheets((current) => [...current, { sheetName: name, rows: [[""]] }]);
    setActiveSheetIndex(sheets.length);
    setSelectedCell({ row: 0, column: 0 });
    setEditValue("");
  }

  function renameSheet() {
    const nextName = sheetNameDraft.trim();
    if (!nextName || sheets.some((sheet, index) => index !== activeSheetIndex && sheet.sheetName.toLowerCase() === nextName.toLowerCase())) return;
    commitSheets((current) => current.map((sheet, index) => index === activeSheetIndex ? { ...sheet, sheetName: nextName } : sheet));
    setSheetNameDraft("");
  }

  function deleteSheet() {
    if (sheets.length <= 1) return;
    commitSheets((current) => current.filter((_, index) => index !== activeSheetIndex));
    setActiveSheetIndex(Math.max(0, activeSheetIndex - 1));
    setSelectedCell(null);
  }

  function deleteRow() {
    if (!selectedCell || !rows.length) return;
    commitSheets((current) => current.map((sheet, index) => index !== activeSheetIndex ? sheet : { ...sheet, rows: sheet.rows.filter((_, rowIndex) => rowIndex !== selectedCell.row) }));
    setSelectedCell(null);
  }

  function deleteColumn() {
    if (!selectedCell || !rows.length) return;
    commitSheets((current) => current.map((sheet, index) => index !== activeSheetIndex ? sheet : { ...sheet, rows: sheet.rows.map((row) => row.filter((_, columnIndex) => columnIndex !== selectedCell.column)) }));
    setSelectedCell(null);
  }

  function chooseCell(row, column) {
    setSelectedCell({ row, column });
    setEditValue(String(rows[row]?.[column] ?? ""));
  }

  function updateSelectedCell() {
    if (!selectedCell) return;
    commitSheets((current) => current.map((sheet, index) => index !== activeSheetIndex ? sheet : {
      ...sheet,
      rows: sheet.rows.map((row, rowIndex) => rowIndex !== selectedCell.row ? row : row.map((cell, columnIndex) => columnIndex === selectedCell.column ? editValue : cell)),
    }));
  }

  function addRow() {
    if (rows.length >= MAX_ROWS) return;
    commitSheets((current) => current.map((sheet, index) => index !== activeSheetIndex ? sheet : { ...sheet, rows: [...sheet.rows, Array(Math.max(1, ...sheet.rows.map((row) => row.length))).fill("")] }));
  }

  function addColumn() {
    const width = Math.max(0, ...rows.map((row) => row.length));
    if (width >= MAX_COLUMNS) return;
    commitSheets((current) => current.map((sheet, index) => index !== activeSheetIndex ? sheet : { ...sheet, rows: sheet.rows.map((row) => [...row, ""]) }));
  }

  function downloadOds() {
    try {
      const blob = createOdsBlob(sheets);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = (item?.fileName || "spreadsheet.ods").replace(/\.(xlsx|ods)$/i, "") + "-edited.ods";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause?.message || "Unable to export the edited ODS workbook.");
    }
  }

  async function useEditedWorkbook() {
    if (!onReplace) return;
    try {
      const blob = createOdsBlob(sheets);
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare the edited workbook."));
        reader.onerror = () => reject(new Error("Unable to prepare the edited workbook."));
        reader.readAsDataURL(blob);
      });
      onReplace({
        ...item,
        dataUrl,
        fileName: (item?.fileName || "spreadsheet").replace(/\.(xlsx|ods)$/i, "") + "-edited.ods",
        mimeType: "application/vnd.oasis.opendocument.spreadsheet",
        sizeBytes: blob.size,
      });
      setEdited(false);
    } catch (cause) {
      setError(cause?.message || "Unable to attach the edited workbook.");
    }
  }

  if (loading) return <p role="status" className="p-6 text-center text-sm text-gray-400">Reading workbook…</p>;
  if (error) return <div className="p-5"><p role="alert" className="text-sm text-amber-300">{error}</p><p className="mt-2 text-xs text-gray-500">The original workbook is still attached and can be downloaded or sent to AI.</p></div>;
  if (!sheets.length) return <p className="p-6 text-center text-sm text-gray-400">No worksheets were found.</p>;

  return <div className="max-h-[72vh] overflow-auto rounded-lg border border-gray-700">
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-gray-900 px-3 py-2 text-xs text-gray-300">
      <span>{activeSheet.sheetName}</span><span>{rows.length} rows · up to {Math.max(1, ...rows.map((row) => row.length))} columns · {sheets.length} sheets</span>
    </div>
    {sheets.length > 1 && <div className="flex gap-1 overflow-x-auto border-b border-gray-800 bg-gray-950 p-2" role="tablist" aria-label="Workbook sheets">
      {sheets.map((sheet, index) => <button key={sheet.sheetName + index} type="button" role="tab" aria-selected={activeSheetIndex === index} onClick={() => { setActiveSheetIndex(index); setSelectedCell(null); setRowStart(1); }} className={`shrink-0 rounded-md px-3 py-1.5 text-xs ${activeSheetIndex === index ? "bg-emerald-800 text-white" : "bg-gray-800 text-gray-300 hover:bg-gray-700"}`}>{sheet.sheetName}</button>)}
    </div>}
    <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 bg-gray-900/70 px-3 py-2 text-[11px] text-gray-400">
      <label htmlFor="spreadsheet-row-start">Start row</label>
      <input id="spreadsheet-row-start" type="number" min="1" max={Math.max(1, rows.length - 49)} value={rowStart} onChange={(event) => setRowStart(Math.max(1, Math.min(Number(event.target.value) || 1, Math.max(1, rows.length - 49))))} className="w-16 rounded border border-gray-700 bg-gray-950 px-2 py-1 text-gray-200" />
      <span>Showing rows {rowStart}–{Math.min(rows.length, rowStart + 49)}</span>
    </div>
    {rows.length === 0 ? <p className="p-6 text-center text-sm text-gray-400">This worksheet does not contain visible rows. Add a row to start editing.</p> : <table className="min-w-full border-collapse text-left text-xs"><tbody>
      {visibleRows.map((row, visibleIndex) => {
        const rowIndex = rowStart - 1 + visibleIndex;
        return <tr key={rowIndex} className={rowIndex === 0 ? "bg-emerald-950/50 text-emerald-100" : "text-gray-300"}>
          <th className="sticky left-0 border border-gray-800 bg-gray-900 px-2 py-2 text-right text-[10px] text-gray-500">{rowIndex + 1}</th>
          {row.map((cell, cellIndex) => <td key={cellIndex} className="max-w-64 border border-gray-800 p-0">
            <button type="button" title={columnLabel(cellIndex) + (rowIndex + 1) + ": " + String(cell)} onClick={() => chooseCell(rowIndex, cellIndex)} className={`block min-h-8 w-full whitespace-pre-wrap px-3 py-2 text-left ${selectedCell?.row === rowIndex && selectedCell?.column === cellIndex ? "bg-emerald-800/70 text-white ring-1 ring-inset ring-emerald-400" : rowIndex === 0 ? "font-semibold text-emerald-100" : "text-gray-300 hover:bg-gray-800"}`}>{cell}</button>
          </td>)}
        </tr>;
      })}
    </tbody></table>}
    {selectedCell && <div className="border-t border-gray-800 bg-gray-900/70 p-3">
      <label className="mb-1 block text-xs text-gray-400" htmlFor="spreadsheet-cell-editor">Edit cell {columnLabel(selectedCell.column)}{selectedCell.row + 1}</label>
      <div className="flex flex-wrap gap-2">
        <input id="spreadsheet-cell-editor" value={editValue} onChange={(event) => setEditValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") updateSelectedCell(); }} className="min-w-0 flex-1 rounded-md border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-gray-100" />
        <button type="button" onClick={updateSelectedCell} className="rounded-md bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-600">Apply cell</button>
      </div>
    </div>}
    <div className="flex flex-wrap items-center gap-2 border-t border-gray-800 bg-gray-900/70 p-3">
      <button type="button" onClick={undoEdit} disabled={!history.length} className="rounded-md border border-gray-700 px-2.5 py-1.5 text-xs text-gray-200 disabled:opacity-40">Undo</button>
      <button type="button" onClick={redoEdit} disabled={!future.length} className="rounded-md border border-gray-700 px-2.5 py-1.5 text-xs text-gray-200 disabled:opacity-40">Redo</button>
      <span className="mx-1 h-5 border-l border-gray-700" />
      <button type="button" onClick={deleteRow} disabled={!selectedCell} className="rounded-md border border-gray-700 px-2.5 py-1.5 text-xs text-gray-200 disabled:opacity-40">Delete selected row</button>
      <button type="button" onClick={deleteColumn} disabled={!selectedCell} className="rounded-md border border-gray-700 px-2.5 py-1.5 text-xs text-gray-200 disabled:opacity-40">Delete selected column</button>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 bg-gray-900/70 p-3">
      <input aria-label="New sheet name" value={sheetNameDraft} onChange={(event) => setSheetNameDraft(event.target.value)} placeholder="Rename active sheet" className="min-w-0 flex-1 rounded-md border border-gray-700 bg-gray-950 px-3 py-2 text-xs text-gray-100" />
      <button type="button" onClick={renameSheet} disabled={!sheetNameDraft.trim()} className="rounded-md border border-gray-700 px-3 py-2 text-xs text-gray-200 disabled:opacity-40">Rename sheet</button>
      <button type="button" onClick={addSheet} disabled={sheets.length >= 50} className="rounded-md border border-gray-700 px-3 py-2 text-xs text-gray-200 disabled:opacity-40">Add sheet</button>
      <button type="button" onClick={deleteSheet} disabled={sheets.length <= 1} className="rounded-md border border-red-900 px-3 py-2 text-xs text-red-300 disabled:opacity-40">Delete sheet</button>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-t border-gray-800 bg-gray-950 p-3">
      <button type="button" onClick={addRow} disabled={rows.length >= MAX_ROWS} className="rounded-md border border-gray-700 px-3 py-2 text-xs text-gray-200 disabled:opacity-40">Add row</button>
      <button type="button" onClick={addColumn} disabled={Math.max(0, ...rows.map((row) => row.length)) >= MAX_COLUMNS} className="rounded-md border border-gray-700 px-3 py-2 text-xs text-gray-200 disabled:opacity-40">Add column</button>
      <button type="button" onClick={downloadOds} className="ml-auto rounded-md border border-emerald-700 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-950">Download edited ODS</button>{onReplace && <button type="button" onClick={useEditedWorkbook} className="rounded-md bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600">Use edited file in chat</button>}
      {edited && <span className="w-full text-[11px] text-emerald-300">Unsaved edits · download to save a new ODS copy. Original attachment remains unchanged.</span>}
    </div>
    <p className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Local editing preview · up to 50 sheets, 100 rows per sheet and 20 columns. Undo/redo is available during this preview session. Export creates a new ODS file; original file remains unchanged. XLSX files can be previewed and exported as ODS.</p>
  </div>;
}
