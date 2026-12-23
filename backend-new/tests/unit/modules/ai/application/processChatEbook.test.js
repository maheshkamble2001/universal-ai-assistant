import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { processChatEbook } from "../../../../../src/modules/ai/application/processChatEbook.js";

const crc32 = (buffer) => {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

function makeZip(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const [name, value] of entries) {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.from(value);
    const compressed = deflateRawSync(raw);
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    localParts.push(local, nameBytes, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6); central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBytes);
    offset += local.length + nameBytes.length + compressed.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

const epubBytes = makeZip([
  ["mimetype", "application/epub+zip"],
  ["META-INF/container.xml", '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>'],
  ["OEBPS/content.opf", '<package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Aether Guide</dc:title><dc:creator>OpenAI</dc:creator></metadata><manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>'],
  ["OEBPS/chapter.xhtml", "<html><body><h1>Welcome</h1><p>EPUB content.</p></body></html>"],
]);
const dataUrl = (bytes) => "data:application/epub+zip;base64," + bytes.toString("base64");
const makeAudit = () => {
  const records = [];
  return { records, recordEvent: async (...args) => records.push(args) };
};

test("extracts EPUB text and preserves the existing result and lifecycle contract", async () => {
  const audit = makeAudit();
  const result = await processChatEbook({
    rawEbook: { fileName: "guide.epub", dataUrl: dataUrl(epubBytes) },
    recordEvent: audit.recordEvent,
  });
  assert.equal(result.ebook.fileName, "guide.epub");
  assert.equal(result.ebook.mimeType, "application/epub+zip");
  assert.equal(result.ebook.inputType, "ebook");
  assert.match(result.ebook.text, /Welcome/);
  assert.equal(result.ebook.metrics.title, "Aether Guide");
  assert.deepEqual(audit.records.map(([action]) => action), [
    "ai.chat.ebook.received",
    "ai.chat.ebook.validated",
    "ai.chat.ebook.extraction_started",
    "ai.chat.ebook.extracted",
  ]);
});

test("returns null when no EPUB attachment was supplied", async () => {
  assert.deepEqual(await processChatEbook({}), { ebook: null });
});

test("rejects malformed EPUB input with the existing error contract", async () => {
  await assert.rejects(
    processChatEbook({ rawEbook: { fileName: "bad.epub", dataUrl: "data:application/epub+zip;base64,QQ" } }),
    { code: "CHAT_EPUB_TYPE_INVALID", statusCode: 400 },
  );
});

test("does not fail extraction when audit recording is unavailable", async () => {
  const result = await processChatEbook({
    rawEbook: { fileName: "guide.epub", dataUrl: dataUrl(epubBytes) },
    recordEvent: async () => { throw new Error("audit unavailable"); },
  });
  assert.match(result.ebook.text, /EPUB content/);
});
