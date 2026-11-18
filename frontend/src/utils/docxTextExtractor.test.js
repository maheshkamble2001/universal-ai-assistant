import test from "node:test";
import assert from "node:assert/strict";
import { extractDocxText } from "./docxTextExtractor.js";

test("rejects non-DOCX filenames", async () => {
  await assert.rejects(
    extractDocxText({ name: "notes.pdf", size: 20 }),
    /Choose a .docx/
  );
});

test("rejects DOCX files above the compressed size limit before reading", async () => {
  let read = false;
  await assert.rejects(
    extractDocxText({
      name: "large.docx",
      size: 5 * 1024 * 1024 + 1,
      arrayBuffer: async () => { read = true; return new ArrayBuffer(0); },
    }),
    /between 1 byte and 5 MB/
  );
  assert.equal(read, false);
});

test("rejects malformed DOCX ZIP signatures", async () => {
  await assert.rejects(
    extractDocxText({
      name: "broken.docx",
      size: 4,
      arrayBuffer: async () => new Uint8Array([0, 1, 2, 3]).buffer,
    }),
    /not a valid DOCX ZIP container/
  );
});
