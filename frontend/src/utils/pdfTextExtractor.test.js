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
