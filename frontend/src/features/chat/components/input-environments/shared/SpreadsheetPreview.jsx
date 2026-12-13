import React, { useEffect, useState } from "react";

const MAX_ROWS = 100;
const MAX_COLUMNS = 20;
const decoder = new TextDecoder("utf-8");

function dataUrlBytes(dataUrl) {
  const payload = String(dataUrl || "").split(",", 2)[1];
  if (!payload) throw new Error("Workbook data is missing.");
  const binary = atob(payload);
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

async function unzipEntry(bytes, wantedName) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const endOffset = findEndOfCentralDirectory(bytes);
  const entryCount = view.getUint16(endOffset + 10, true);
  let cursor = view.getUint32(endOffset + 16, true);
  const decoderUtf8 = new TextDecoder("utf-8");
  for (let index = 0; index < entryCount; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Workbook directory is malformed.");
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const entryName = decoderUtf8.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (entryName === wantedName) {
      if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Workbook entry is malformed.");
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = bytes.subarray(start, start + compressedSize);
      if (method === 0) return compressed;
      if (method !== 8 || typeof DecompressionStream === "undefined") throw new Error("This browser cannot decompress this workbook format.");
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}

function xmlDocument(bytes) {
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

async function parseXlsx(bytes) {
  const workbookBytes = await unzipEntry(bytes, "xl/workbook.xml");
  if (!workbookBytes) throw new Error("No Excel workbook information was found.");
  const workbook = xmlDocument(workbookBytes);
  const sheetNode = workbook.getElementsByTagNameNS("*", "sheet")[0];
  if (!sheetNode) throw new Error("No worksheet was found in this workbook.");
  const relationshipId = sheetNode.getAttribute("r:id") || sheetNode.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const relBytes = await unzipEntry(bytes, "xl/_rels/workbook.xml.rels");
  if (!relBytes) throw new Error("Workbook sheet references are missing.");
  const rels = xmlDocument(relBytes);
  const relation = Array.from(rels.getElementsByTagNameNS("*", "Relationship")).find((node) => node.getAttribute("Id") === relationshipId);
  if (!relation) throw new Error("The first worksheet could not be located.");
  const target = relation.getAttribute("Target") || "";
  const sheetPath = normalizePath(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  const sheetBytes = await unzipEntry(bytes, sheetPath);
  if (!sheetBytes) throw new Error("The first worksheet is empty or unavailable.");
  const sharedBytes = await unzipEntry(bytes, "xl/sharedStrings.xml");
  const sharedStrings = sharedBytes ? Array.from(xmlDocument(sharedBytes).getElementsByTagNameNS("*", "si")).map(textOf) : [];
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
  return { sheetName: sheetNode.getAttribute("name") || "Sheet 1", rows };
}

function parseOds(bytes) {
  const rowsBytesPromise = unzipEntry(bytes, "content.xml");
  return rowsBytesPromise.then((contentBytes) => {
    if (!contentBytes) throw new Error("ODS content.xml was not found.");
    const document = xmlDocument(contentBytes);
    const table = document.getElementsByTagNameNS("*", "table")[0];
    if (!table) throw new Error("No sheet was found in this ODS workbook.");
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
    return { sheetName: table.getAttribute("table:name") || "Sheet 1", rows };
  });
}

export default function SpreadsheetPreview({ item }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setResult(null);
    (async () => {
      try {
        const bytes = dataUrlBytes(item?.dataUrl);
        const isOds = /\.ods$/i.test(item?.fileName || "");
        const parsed = isOds ? await parseOds(bytes) : await parseXlsx(bytes);
        if (active) setResult(parsed);
      } catch (cause) {
        if (active) setError(cause?.message || "Unable to preview this workbook.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [item?.dataUrl, item?.fileName]);

  if (loading) return <p role="status" className="p-6 text-center text-sm text-gray-400">Reading workbook…</p>;
  if (error) return <div className="p-5"><p role="alert" className="text-sm text-amber-300">{error}</p><p className="mt-2 text-xs text-gray-500">The original workbook is still attached and can be downloaded or sent to AI.</p></div>;
  if (!result?.rows?.length) return <p className="p-6 text-center text-sm text-gray-400">This workbook does not contain visible rows in its first sheet.</p>;

  return <div className="max-h-[72vh] overflow-auto rounded-lg border border-gray-700">
    <div className="sticky top-0 z-10 flex items-center justify-between bg-gray-900 px-3 py-2 text-xs text-gray-300">
      <span>{result.sheetName}</span><span>{result.rows.length} rows · up to {MAX_COLUMNS} columns</span>
    </div>
    <table className="min-w-full border-collapse text-left text-xs">
      <tbody>{result.rows.map((row, rowIndex) => <tr key={rowIndex} className={rowIndex === 0 ? "bg-emerald-950/50 text-emerald-100" : "text-gray-300"}>
        {row.map((cell, cellIndex) => rowIndex === 0
          ? <th key={cellIndex} className="border border-gray-800 px-3 py-2 font-semibold">{cell}</th>
          : <td key={cellIndex} className="max-w-64 whitespace-pre-wrap border border-gray-800 px-3 py-2">{cell}</td>)}
      </tr>)}</tbody>
    </table>
    <p className="border-t border-gray-800 px-3 py-2 text-[10px] text-gray-500">Safe read-only preview of the first sheet · limited to {MAX_ROWS} rows and {MAX_COLUMNS} columns. Formulas are shown as stored values, not executed.</p>
  </div>;
}
