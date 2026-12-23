import pdfParse from "pdf-parse";
import mammoth from "mammoth";

export async function parsePdfDocument(bytes) {
  return pdfParse(bytes, { max: 0 });
}

export async function parseDocxDocument(bytes) {
  return mammoth.extractRawText({ buffer: bytes });
}

export function extractRtfText(bytes) {
  return bytes.toString("latin1")
    .replace(/\\'[0-9a-f]{2}/gi, (value) => String.fromCharCode(Number.parseInt(value.slice(2), 16)))
    .replace(/\\u(-?\\d+)\\??/g, (_match, value) => String.fromCharCode((Number(value) + 65536) % 65536))
    .replace(/\\(par|line)\\b ?/gi, "\\n")
    .replace(/\\tab\\b ?/gi, "\\t")
    .replace(/\\([\\\\{}])/g, "$1")
    .replace(/\\[a-zA-Z]+-?\\d* ?/g, "")
    .replace(/[{}]/g, "")
    .replace(/\\~/g, " ")
    .replace(/\\-/g, "")
    .trim();
}
