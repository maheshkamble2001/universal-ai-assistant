import test from "node:test";
import assert from "node:assert/strict";
import { extractPdfText } from "./pdfTextExtractor.js";

test("rejects non-PDF filenames", async () => {
  await assert.rejects(extractPdfText({ name: "notes.txt", size: 10 }), /Choose a .pdf/);
});

test("rejects PDFs above the file-size limit before reading", async () => {
  let read = false;
  await assert.rejects(
    extractPdfText({
      name: "large.pdf",
      size: 10 * 1024 * 1024 + 1,
      arrayBuffer: async () => { read = true; return new ArrayBuffer(0); },
    }),
    /between 1 byte and 10 MB/
  );
  assert.equal(read, false);
});

test("rejects invalid PDF signatures", async () => {
  await assert.rejects(
    extractPdfText({
      name: "broken.pdf",
      size: 5,
      arrayBuffer: async () => new TextEncoder().encode("nope!").buffer,
    }),
    /valid PDF signature/
  );
});

function createPdfFixture(pageTexts) {
  const destroyed = { value: false };
  const pages = pageTexts.map((text) => ({
    getTextContent: async () => ({
      items: text ? [{ str: text }] : [],
    }),
    getViewport: ({ scale }) => ({ width: 100 * scale, height: 140 * scale }),
    render: () => ({ promise: Promise.resolve() }),
    cleanup() {},
  }));
  return {
    destroyed,
    pdfjsLibImpl: {
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: pages.length,
          getPage: async (pageNumber) => pages[pageNumber - 1],
          destroy: async () => { destroyed.value = true; },
        }),
        destroy: async () => { destroyed.value = true; },
      }),
    },
  };
}

function validPdfFile() {
  const bytes = new Uint8Array([37, 80, 68, 70, 45, 49]);
  return {
    name: "scan.pdf",
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer,
  };
}

test("OCR extracts scanned pages in a PDF while preserving page order", async () => {
  const fixture = createPdfFixture(["Selectable text from page one.", ""]);
  const result = await extractPdfText(validPdfFile(), {
    pdfjsLibImpl: fixture.pdfjsLibImpl,
    createWorkerImpl: async () => ({
      recognize: async () => ({ data: { text: "Recognized scanned page two." } }),
      terminate: async () => {},
    }),
    canvasFactory: () => ({ width: 0, height: 0, getContext: () => ({}) }),
  });

  assert.equal(result, "Selectable text from page one.\n\nRecognized scanned page two.");
  assert.equal(fixture.destroyed.value, true);
});

test("selectable PDF text does not initialize OCR", async () => {
  const fixture = createPdfFixture(["This page already has enough selectable text to avoid OCR."]);
  let workerCreated = false;
  const result = await extractPdfText(validPdfFile(), {
    pdfjsLibImpl: fixture.pdfjsLibImpl,
    createWorkerImpl: async () => {
      workerCreated = true;
      throw new Error("OCR should not run");
    },
  });

  assert.equal(result, "This page already has enough selectable text to avoid OCR.");
  assert.equal(workerCreated, false);
  assert.equal(fixture.destroyed.value, true);
});


test("PDF extraction forwards the selected Marathi OCR language", async () => {
  const fixture = createPdfFixture([""]);
  let selectedLanguages = null;
  const result = await extractPdfText(validPdfFile(), {
    pdfjsLibImpl: fixture.pdfjsLibImpl,
    ocrLanguages: "mar",
    createWorkerImpl: async (languages) => {
      selectedLanguages = languages;
      return {
        recognize: async () => ({ data: { text: "मराठी दस्तऐवज" } }),
        terminate: async () => {},
      };
    },
    canvasFactory: () => ({ width: 0, height: 0, getContext: () => ({}) }),
  });

  assert.equal(selectedLanguages, "mar");
  assert.equal(result, "मराठी दस्तऐवज");
  assert.equal(fixture.destroyed.value, true);
});
