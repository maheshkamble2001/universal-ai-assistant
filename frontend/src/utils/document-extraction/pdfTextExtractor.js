import { recognizePdfPages } from "./pdfOcr.js";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 100;
const MAX_EXTRACTED_CHARACTERS = 50000;
const MIN_SELECTABLE_TEXT_PER_PAGE = 24;

let defaultPdfjsLibPromise;

async function loadDefaultPdfjsLib() {
  if (!defaultPdfjsLibPromise) {
    defaultPdfjsLibPromise = import("pdfjs-dist/legacy/build/pdf.mjs").then((pdfjsLib) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url
      ).toString();
      return pdfjsLib;
    });
  }
  return defaultPdfjsLibPromise;
}

async function loadOcrWorkerFactory() {
  // Keep the PDF and rendered page images in the browser. Only the pinned OCR
  // engine, WASM core and English language data are fetched from their CDNs.
  const tesseract = await import(
    /* @vite-ignore */ "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/+esm"
  );
  if (typeof tesseract.createWorker !== "function") {
    throw new Error("OCR engine is unavailable.");
  }
  return tesseract.createWorker;
}

export async function extractPdfText(file, {
  onProgress,
  createWorkerImpl,
  pdfjsLibImpl,
  canvasFactory,
  ocrLanguages = "eng",
} = {}) {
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
    const pdfjs = pdfjsLibImpl || await loadDefaultPdfjsLib();
    loadingTask = pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: false });
    pdf = await loadingTask.promise;
    if (pdf.numPages < 1 || pdf.numPages > MAX_PAGES) {
      throw new Error("PDF must contain between 1 and 100 pages.");
    }

    const pageTexts = new Array(pdf.numPages).fill("");
    const scannedPageNumbers = [];
    let characterCount = 0;

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        const content = await page.getTextContent();
        const text = content.items
          .filter((item) => typeof item.str === "string")
          .map((item) => item.str)
          .join(" ")
          .replace(/[\t ]+/g, " ")
          .trim();
        pageTexts[pageNumber - 1] = text;
        characterCount += text.length;
        if (text.length < MIN_SELECTABLE_TEXT_PER_PAGE) {
          scannedPageNumbers.push(pageNumber);
        }
        if (characterCount > MAX_EXTRACTED_CHARACTERS) {
          throw new Error("Extracted PDF text exceeds 50,000 characters. Split the document into smaller parts.");
        }
      } finally {
        page.cleanup?.();
      }
      onProgress?.({
        stage: "extract",
        pageNumber,
        totalPages: pdf.numPages,
        progress: pageNumber / pdf.numPages,
      });
    }

    if (scannedPageNumbers.length > 0) {
      const createWorker = createWorkerImpl || await loadOcrWorkerFactory();
      const ocrResults = await recognizePdfPages(pdf, scannedPageNumbers, {
        createWorker,
        canvasFactory,
        onProgress,
        languages: ocrLanguages,
      });
      for (const [pageNumber, ocrText] of ocrResults) {
        if (ocrText) {
          pageTexts[pageNumber - 1] = [pageTexts[pageNumber - 1], ocrText]
            .filter(Boolean)
            .join("\n");
          const currentLength = pageTexts.reduce((total, pageText) => total + pageText.length, 0);
          if (currentLength > MAX_EXTRACTED_CHARACTERS) {
            throw new Error("Extracted PDF text exceeds 50,000 characters. Split the document into smaller parts.");
          }
        }
      }
    }

    const extracted = pageTexts.join("\n\n").trim();
    if (!extracted) {
      throw new Error("No readable text was found. The PDF may contain blank pages or unsupported image content.");
    }
    if (extracted.length > MAX_EXTRACTED_CHARACTERS) {
      throw new Error("Extracted PDF text exceeds 50,000 characters. Split the document into smaller parts.");
    }
    return extracted;
  } catch (error) {
    if (error?.name === "PasswordException") {
      throw new Error("Password-protected PDFs are not supported. Remove the password and retry.");
    }
    if (error instanceof Error && /^(PDF must|Extracted PDF|No readable text|OCR )/.test(error.message)) throw error;
    throw new Error("Unable to read this PDF. It may be malformed, damaged, encrypted, or use unsupported features.");
  } finally {
    if (pdf) await pdf.destroy();
    else if (loadingTask) await loadingTask.destroy();
  }
}
