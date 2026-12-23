import test from "node:test";
import assert from "node:assert/strict";
import { parseEpubDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/epubInputParser.js";

test("parses a valid EPUB data URL and sanitizes its filename", () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2]);
  const parsed = parseEpubDataUrl({ fileName: "my book.epub", dataUrl: \`data:application/epub+zip;base64,\${bytes.toString("base64")}\` });
  assert.equal(parsed.valid, true);
  assert.equal(parsed.fileName, "my_book.epub");
  assert.equal(parsed.mimeType, "application/epub+zip");
  assert.deepEqual(parsed.bytes, bytes);
});

test("rejects wrong MIME, extension, malformed Base64 and non-ZIP signatures", () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
  const dataUrl = \`data:application/epub+zip;base64,\${bytes.toString("base64")}\`;
  assert.equal(parseEpubDataUrl({ fileName: "book.pdf", dataUrl }).valid, false);
  assert.equal(parseEpubDataUrl({ fileName: "book.epub", dataUrl: dataUrl.replace("application/epub+zip", "application/zip") }).valid, false);
  assert.equal(parseEpubDataUrl({ fileName: "book.epub", dataUrl: "data:application/epub+zip;base64,%%%" }).valid, false);
  const wrongSignature = Buffer.from("not zip").toString("base64");
  assert.equal(parseEpubDataUrl({ fileName: "book.epub", dataUrl: \`data:application/epub+zip;base64,\${wrongSignature}\` }).valid, false);
});

test("uses the default filename when none is supplied", () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
  const parsed = parseEpubDataUrl({ dataUrl: \`data:application/epub+zip;base64,\${bytes.toString("base64")}\` });
  assert.equal(parsed.fileName, "book.epub");
  assert.equal(parsed.valid, true);
});
