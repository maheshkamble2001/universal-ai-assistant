import ExcelJS from "exceljs";
import csvParser from "csv-parser";
import { Readable } from "node:stream";
import { extractOpenDocumentArchive } from "./openDocumentParser.js";


export function inspectSpreadsheetSignature({ mimeType, bytes } = {}) {
  if (typeof mimeType !== "string" || !Buffer.isBuffer(bytes)) {
    return { isXlsx: false, isOds: false, isCsv: false };
  }

  const isXlsx = mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    && bytes.subarray(0, 2).toString("ascii") === "PK";
  const isOds = mimeType === "application/vnd.oasis.opendocument.spreadsheet"
    && bytes.subarray(0, 2).toString("ascii") === "PK";
  const isCsv = (mimeType === "text/csv" || mimeType === "application/csv") && !bytes.includes(0);

  return { isXlsx, isOds, isCsv };
}

const MAX_SPREADSHEET_ROWS = 5000;
const MAX_SPREADSHEET_COLUMNS = 100;
const MAX_EXTRACTED_CHARS = 100_000;

export async function extractSpreadsheetContent({ bytes, isOds, isXlsx }) {
  let extractedText = "", rowCount = 0, sheetCount = 0, columnCount = 0;
          if (isOds) {
            const parsed = extractOpenDocumentArchive(bytes, "application/vnd.oasis.opendocument.spreadsheet", "ods");
            extractedText = parsed.text;
            rowCount = parsed.rowCount;
            sheetCount = parsed.sheetCount;
            columnCount = parsed.columnCount;
            if (rowCount > MAX_SPREADSHEET_ROWS || columnCount > MAX_SPREADSHEET_COLUMNS) throw Object.assign(new Error("ODS spreadsheet exceeds the 5,000 row or 100 column limit."), { code: "CHAT_SPREADSHEET_DIMENSIONS_TOO_LARGE", statusCode: 413 });
          } else if (isXlsx) {
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.load(bytes);
            sheetCount = workbook.worksheets.length;
            for (const worksheet of workbook.worksheets) {
              extractedText += `\n\n[Sheet: ${worksheet.name}]\n`;
              let sheetRows = 0;
              worksheet.eachRow({ includeEmpty: false }, (row) => {
                sheetRows += 1;
                if (sheetRows > MAX_SPREADSHEET_ROWS || rowCount >= MAX_SPREADSHEET_ROWS) throw Object.assign(new Error("Spreadsheet exceeds the 5,000 row limit."), { code: "CHAT_SPREADSHEET_ROWS_TOO_MANY", statusCode: 413 });
                const values = row.values.slice(1, MAX_SPREADSHEET_COLUMNS + 1).map((value) => {
                  if (value === null || value === undefined) return "";
                  if (typeof value === "object") {
                    if ("text" in value) return String(value.text ?? "");
                    if ("result" in value) return String(value.result ?? "");
                    if ("richText" in value) return value.richText.map((part) => part.text || "").join("");
                    return JSON.stringify(value);
                  }
                  return String(value);
                });
                columnCount = Math.max(columnCount, values.length);
                extractedText += values.join("\t") + "\n";
                rowCount += 1;
                if (extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Extracted spreadsheet text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
              });
            }
          } else {
            const csvText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
            const parser = Readable.from([csvText]).pipe(csvParser({ headers: false, maxRowBytes: 1024 * 1024 }));
            for await (const row of parser) {
              if (rowCount >= MAX_SPREADSHEET_ROWS) throw Object.assign(new Error("Spreadsheet exceeds the 5,000 row limit."), { code: "CHAT_SPREADSHEET_ROWS_TOO_MANY", statusCode: 413 });
              const values = Object.values(row).slice(0, MAX_SPREADSHEET_COLUMNS).map((value) => String(value ?? ""));
              columnCount = Math.max(columnCount, values.length);
              extractedText += values.join("\t") + "\n";
              rowCount += 1;
              if (extractedText.length > MAX_EXTRACTED_CHARS) throw Object.assign(new Error("Extracted spreadsheet text exceeds the 100,000 character limit."), { code: "CHAT_SPREADSHEET_TEXT_TOO_LARGE", statusCode: 413 });
            }
            sheetCount = 1;
          }

  return { extractedText, rowCount, sheetCount, columnCount };
}
