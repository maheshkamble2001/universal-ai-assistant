import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 100;
const MAX_EXTRACTED_CHARACTERS = 50000;

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export async function extractPdfText(file) {
  if (!file || !file.name?.toLowerCase().endsWith(".pdf")) {
    throw new Error("Choose a .pdf document.");
  }
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_FILE_BYTES) {
    throw new Error("PDF file must be between 1 byte and 10 MB.");
  }

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength < 5 || buffer.byteLength > MAX_FILE_BYTES) {
    throw new Error("PDF file is empty, truncated, or exceeds the 10 MB limit.");
  }
  const bytes = new Uint8Array(buffer);
  if (new TextDecoder("latin1").decode(bytes.subarray(0, 5)) !== "%PDF-") {
    throw new Error("The selected file does not have a valid PDF signature.");
  }

  let loadingTask;
  let pdf;
  try {
    loadingTask = pdfjsLib.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: false });
    pdf = await loadingTask.promise;
    if (pdf.numPages < 1 || pdf.numPages > MAX_PAGES) {
      throw new Error("PDF must contain between 1 and 100 pages.");
    }

    const pages = [];
    let characterCount = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .filter((item) => typeof item.str === "string")
        .map((item) => item.str)
        .join(" ")
        .replace(/[\\t ]+/g, " ")
        .trim();
      if (text) {
        characterCount += text.length;
        if (characterCount > MAX_EXTRACTED_CHARACTERS) {
          throw new Error("Extracted PDF text exceeds 50,000 characters. Split the document into smaller parts.");
        }
        pages.push(text);
      }
    }
    const extracted = pages.join("\n\n").trim();
    if (!extracted) {
      throw new Error("No selectable text was found. Scanned/image-only PDFs need OCR and are not supported in this step.");
    }
    return extracted;
  } catch (error) {
    if (error?.name === "PasswordException") {
      throw new Error("Password-protected PDFs are not supported. Remove the password and retry.");
    }
    if (error instanceof Error && /^(PDF must|Extracted PDF|No selectable text)/.test(error.message)) throw error;
    throw new Error("Unable to read this PDF. It may be malformed, damaged, encrypted, or use unsupported features.");
  } finally {
    if (pdf) await pdf.destroy();
    else if (loadingTask) await loadingTask.destroy();
  }
}
