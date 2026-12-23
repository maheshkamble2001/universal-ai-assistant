import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import { extractOpenDocumentArchive } from "./openDocumentParser.js";

export async function parsePdfDocument(bytes) {
  return pdfParse(bytes, { max: 0 });
}

export async function parseDocxDocument(bytes) {
  return mammoth.extractRawText({ buffer: bytes });
}

export function extractRtfText(bytes) {
  return bytes.toString("latin1")
    .replace(/\\'[0-9a-f]{2}/gi, (value) => String.fromCharCode(Number.parseInt(value.slice(2), 16)))
    .replace(/\\u(-?\d+)\??/g, (_match, value) => String.fromCharCode((Number(value) + 65536) % 65536))
    .replace(/\\(par|line)\b ?/gi, "\n")
    .replace(/\\tab\b ?/gi, "\t")
    .replace(/\\([\\{}])/g, "$1")
    .replace(/\\[a-zA-Z]+-?\d* ?/g, "")
    .replace(/[{}]/g, "")
    .replace(/\\~/g, " ")
    .replace(/\\-/g, "")
    .trim();
}


export async function extractDocumentText({ bytes, isPdf, isDocx, isOdt, isRtf, clientExtractedText = "" }) {
  let extractedText = "";
  let pageCount = null;
  const browserTextProvided = Boolean(clientExtractedText);

  if (isPdf) {
    const parsed = await parsePdfDocument(bytes);
    if (clientExtractedText.length > 50_000) {
      throw Object.assign(new Error("Client-extracted PDF text exceeds the 50,000 character limit."), {
        code: "CHAT_PDF_OCR_TEXT_TOO_LARGE",
        statusCode: 413,
      });
    }
    extractedText = clientExtractedText || parsed.text || "";
    pageCount = parsed.numpages ?? null;
  } else if (isDocx) {
    const parsed = await parseDocxDocument(bytes);
    extractedText = parsed.value || "";
  } else if (isOdt) {
    const parsed = extractOpenDocumentArchive(bytes, "application/vnd.oasis.opendocument.text", "odt");
    extractedText = parsed.text;
  } else if (isRtf) {
    extractedText = extractRtfText(bytes);
  } else {
    extractedText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  return {
    text: extractedText.replace(/\\u0000/g, "").trim(),
    pageCount,
    browserTextProvided,
  };
}
