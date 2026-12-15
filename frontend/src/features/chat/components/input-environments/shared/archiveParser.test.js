import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { parseTar, parseZip, createZip, createTar, compressArchiveData, detectArchiveSignature, safePath, decompressArchiveData, decodeZipName } from "./archiveParser.js";

function makeTarEntry(name, data = "", type = "0") {
  const payload = new TextEncoder().encode(data);
  const header = new Uint8Array(512);
  const write = (offset, length, value) => header.set(new TextEncoder().encode(value).subarray(0, length), offset);
  write(0, 100, name);
  write(100, 8, "0000644\0");
  write(108, 8, "0000000\0");
  write(116, 8, "0000000\0");
  write(124, 12, payload.length.toString(8).padStart(11, "0") + "\0");
  write(136, 12, "00000000000\0");
  header.fill(32, 148, 156);
  write(156, 1, type);
  write(257, 6, "ustar\0");
  write(263, 2, "00");
  let checksum = 0;
  for (const byte of header) checksum += byte;
  write(148, 8, checksum.toString(8).padStart(6, "0") + "\0 ");
  const padded = new Uint8Array(Math.ceil(payload.length / 512) * 512);
  padded.set(payload);
  const archive = new Uint8Array(512 + padded.length + 1024);
  archive.set(header);
  archive.set(padded, 512);
  return archive;
}

function makeTarSequence(...archives) {
  const records = archives.map((archive) => archive.subarray(0, archive.length - 1024));
  const length = records.reduce((total, record) => total + record.length, 0);
  const combined = new Uint8Array(length + 1024);
  let offset = 0;
  for (const record of records) { combined.set(record, offset); offset += record.length; }
  return combined;
}

function makePaxPathRecord(path) {
  const encoder = new TextEncoder();
  const body = "path=" + path + "\n";
  let length = encoder.encode(body).length + 2;
  while (true) {
    const next = encoder.encode(String(length) + " " + body).length;
    if (next === length) return encoder.encode(String(length) + " " + body);
    length = next;
  }
}

test("accepts a valid TAR regular file and preserves its bytes", () => {
  const result = parseTar(makeTarEntry("notes.txt", "hello"));
  assert.equal(result.length, 1);
  assert.equal(result[0].path, "notes.txt");
  assert.equal(new TextDecoder().decode(result[0].data), "hello");
});

test("rejects a TAR header with a corrupted checksum", () => {
  const archive = makeTarEntry("notes.txt", "hello");
  archive[0] ^= 1;
  assert.throws(() => parseTar(archive), /checksum is invalid/);
});

test("rejects non-zero trailing data after the TAR end marker", () => {
  const original = makeTarEntry("notes.txt", "hello");
  const archive = new Uint8Array(original.length + 2);
  archive.set(original);
  archive.set([1, 2], original.length);
  assert.throws(() => parseTar(archive), /non-zero data after its end marker/);
});

test("rejects a truncated TAR header after valid entries", () => {
  const original = makeTarEntry("notes.txt", "hello");
  const archive = new Uint8Array(512 + 512 + 17);
  archive.set(original.subarray(0, 512 + 512));
  archive.set(new Uint8Array(17).fill(65), 1024);
  assert.throws(() => parseTar(archive), /truncated header/);
});

test("marks a TAR entry with truncated payload bytes as unavailable", () => {
  const archive = makeTarEntry("short.txt", "x");
  const write = (offset, value) => archive.set(new TextEncoder().encode(value), offset);
  write(124, "00000000002" + String.fromCharCode(0));
  archive.fill(32, 148, 156);
  let checksum = 0;
  for (let index = 0; index < 512; index += 1) checksum += index >= 148 && index < 156 ? 32 : archive[index];
  write(148, checksum.toString(8).padStart(6, "0") + String.fromCharCode(0) + " ");
  const result = parseTar(archive.slice(0, 513));
  assert.match(result[0].error, /truncated/);
});

test("allows exactly 500 TAR entries and rejects a 501st entry", () => {
  const makeManyEntries = (count) => {
    const archive = new Uint8Array(count * 512 + 1024);
    for (let index = 0; index < count; index += 1) {
      archive.set(makeTarEntry("file-" + index + ".txt").subarray(0, 512), index * 512);
    }
    return archive;
  };
  assert.equal(parseTar(makeManyEntries(500)).length, 500);
  assert.throws(() => parseTar(makeManyEntries(501)), /entry limit reached/);
});

test("rejects Windows drive and backslash traversal paths", () => {
  assert.equal(safePath("C:\\Windows\\system.ini"), false);
  assert.equal(safePath("..\\secret.txt"), false);
  assert.equal(safePath("folder\\notes.txt"), true);
  assert.equal(safePath("notes\u0000.txt"), false);
  assert.equal(safePath("notes\u001f.txt"), false);
});

test("does not expose TAR symbolic links as downloadable files", () => {
  const result = parseTar(makeTarEntry("link", "target", "2"));
  assert.equal(result[0].data, undefined);
  assert.match(result[0].error, /links/);
});

test("rejects absolute and parent-traversal archive paths", () => {
  assert.equal(safePath("../secret.txt"), false);
  assert.equal(safePath("/etc/passwd"), false);
  assert.equal(safePath("folder/notes.txt"), true);
});


function fixtureCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function makeZip(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const data = encoder.encode(entry.data || "");
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    const checksum = fixtureCrc32(data);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    localParts.push(local);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, entry.unixMode ? 0x0314 : 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    if (entry.unixMode) cv.setUint32(38, (entry.unixMode << 16) >>> 0, true);
    cv.setUint32(42, localOffset, true);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length;
  }
  const localLength = localParts.reduce((sum, part) => sum + part.length, 0);
  const centralLength = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralLength, true);
  ev.setUint32(16, localLength, true);
  const archive = new Uint8Array(localLength + centralLength + end.length);
  let cursor = 0;
  for (const part of localParts) { archive.set(part, cursor); cursor += part.length; }
  for (const part of centralParts) { archive.set(part, cursor); cursor += part.length; }
  archive.set(end, cursor);
  return archive;
}

test("decodes ZIP legacy filenames using CP437", () => {
  assert.equal(decodeZipName(new Uint8Array([0x82, 0x2e, 0x74, 0x78, 0x74]), false), "é.txt");
});

test("uses a CRC-matched ZIP Unicode Path extra field", () => {
  const originalName = new Uint8Array([0x82, 0x2e, 0x74, 0x78, 0x74]);
  const unicodeName = new TextEncoder().encode("café.txt");
  const field = new Uint8Array(4 + 5 + unicodeName.length);
  const view = new DataView(field.buffer);
  view.setUint16(0, 0x7075, true);
  view.setUint16(2, 5 + unicodeName.length, true);
  field[4] = 1;
  view.setUint32(5, fixtureCrc32(originalName), true);
  field.set(unicodeName, 9);
  assert.equal(decodeZipName(originalName, false, field), "café.txt");
});

test("ignores ZIP Unicode Path extra fields with a mismatched filename CRC", () => {
  const originalName = new Uint8Array([0x82, 0x2e, 0x74, 0x78, 0x74]);
  const field = new Uint8Array(17);
  const view = new DataView(field.buffer);
  view.setUint16(0, 0x7075, true);
  view.setUint16(2, 13, true);
  field[4] = 1;
  view.setUint32(5, 0, true);
  field.set(new TextEncoder().encode("fake.txt"), 9);
  assert.equal(decodeZipName(originalName, false, field), "é.txt");
});

test("parses a valid stored ZIP entry", async () => {
  const result = await parseZip(makeZip([{ name: "hello.txt", data: "hello zip" }]));
  assert.equal(result.length, 1);
  assert.equal(result[0].path, "hello.txt");
  assert.equal(new TextDecoder().decode(result[0].data), "hello zip");
});

test("rejects ZIP entries with parent traversal paths", async () => {
  const result = await parseZip(makeZip([{ name: "../secret.txt", data: "secret" }]));
  assert.equal(result.length, 0);
});

test("rejects every ZIP entry when paths are duplicated", async () => {
  const result = await parseZip(makeZip([
    { name: "same.txt", data: "first" },
    { name: "same.txt", data: "second" },
  ]));
  assert.equal(result.length, 2);
  assert.equal(result[0].data, undefined);
  assert.equal(result[1].data, undefined);
  assert.match(result[0].error, /all entries with this path were rejected/);
  assert.match(result[1].error, /all entries with this path were rejected/);
});

test("rejects ZIP archives whose central directory extends beyond the EOCD", async () => {
  const archive = makeZip([{ name: "boundary.txt", data: "payload" }]);
  const view = new DataView(archive.buffer);
  const eocdOffset = archive.length - 22;
  view.setUint32(eocdOffset + 12, view.getUint32(eocdOffset + 12, true) + 1, true);
  assert.throws(() => parseZip(archive), /central directory is malformed/);
});

test("rejects multi-disk ZIP directory metadata", async () => {
  const archive = makeZip([{ name: "disk.txt", data: "payload" }]);
  const view = new DataView(archive.buffer);
  view.setUint16(archive.length - 22 + 4, 1, true);
  assert.throws(() => parseZip(archive), /Multi-disk ZIP archives are not supported/);
});

test("rejects ZIP EOCD entry counts that disagree with the central directory", async () => {
  const archive = makeZip([{ name: "count.txt", data: "payload" }]);
  const view = new DataView(archive.buffer);
  view.setUint16(archive.length - 22 + 8, 2, true);
  view.setUint16(archive.length - 22 + 10, 2, true);
  assert.throws(() => parseZip(archive), /central directory entry is truncated or invalid/);
});

test("rejects ZIP64 end-of-directory sentinel metadata", async () => {
  const archive = makeZip([{ name: "zip64.txt", data: "payload" }]);
  const view = new DataView(archive.buffer);
  view.setUint32(archive.length - 22 + 16, 0xffffffff, true);
  assert.throws(() => parseZip(archive), /ZIP64 archives are not supported/);
});

test("rejects malformed ZIP central directory signatures", async () => {
  const archive = makeZip([{ name: "a.txt", data: "a" }]);
  const view = new DataView(archive.buffer);
  const centralOffset = view.getUint32(archive.length - 22 + 16, true);
  archive[centralOffset] = 0;
  assert.throws(() => parseZip(archive), /central directory entry is truncated or invalid/);
});

test("rejects ZIP central records pointing into another entry payload", async () => {
  const archive = makeZip([
    { name: "first.txt", data: "first payload" },
    { name: "second.txt", data: "second payload" },
  ]);
  const view = new DataView(archive.buffer);
  const centralOffset = view.getUint32(archive.length - 22 + 16, true);
  const firstCentralLength = 46 + new TextEncoder().encode("first.txt").length;
  const secondCentralOffset = centralOffset + firstCentralLength;
  const firstDataOffset = 30 + new TextEncoder().encode("first.txt").length;
  view.setUint32(secondCentralOffset + 42, firstDataOffset, true);
  const result = await parseZip(archive);
  assert.match(result[1].error, /Invalid local file record/);
});

function makeZipWithDataDescriptor({ corruptCrc = false, corruptSize = false, corruptExpandedSize = false, signed = true } = {}) {
  const original = makeZip([{ name: "descriptor.txt", data: "descriptor payload" }]);
  const originalView = new DataView(original.buffer);
  const eocdOffset = original.length - 22;
  const centralOffset = originalView.getUint32(eocdOffset + 16, true);
  const checksum = originalView.getUint32(14, true);
  const compressedSize = originalView.getUint32(18, true);
  const expandedSize = originalView.getUint32(22, true);
  const descriptor = new Uint8Array(signed ? 16 : 12);
  const descriptorView = new DataView(descriptor.buffer);
  const valueOffset = signed ? 4 : 0;
  if (signed) descriptorView.setUint32(0, 0x08074b50, true);
  descriptorView.setUint32(valueOffset, corruptCrc ? checksum ^ 1 : checksum, true);
  descriptorView.setUint32(valueOffset + 4, corruptSize ? compressedSize + 1 : compressedSize, true);
  descriptorView.setUint32(valueOffset + 8, corruptExpandedSize ? expandedSize + 1 : expandedSize, true);
  const result = new Uint8Array(original.length + descriptor.length);
  result.set(original.subarray(0, centralOffset), 0);
  result.set(descriptor, centralOffset);
  result.set(original.subarray(centralOffset), centralOffset + descriptor.length);
  const resultEocd = eocdOffset + descriptor.length;
  const resultView = new DataView(result.buffer);
  resultView.setUint16(6, 0x08, true);
  resultView.setUint32(14, 0, true);
  resultView.setUint32(18, 0, true);
  resultView.setUint32(22, 0, true);
  resultView.setUint16(centralOffset + descriptor.length + 8, 0x08, true);
  resultView.setUint32(resultEocd + 16, centralOffset + descriptor.length, true);
  return result;
}

test("accepts ZIP entries with a valid signed data descriptor", async () => {
  const result = await parseZip(makeZipWithDataDescriptor());
  assert.equal(result.length, 1);
  assert.equal(new TextDecoder().decode(result[0].data), "descriptor payload");
});

test("accepts ZIP entries with a valid unsigned data descriptor", async () => {
  const result = await parseZip(makeZipWithDataDescriptor({ signed: false }));
  assert.equal(result.length, 1);
  assert.equal(new TextDecoder().decode(result[0].data), "descriptor payload");
});

test("rejects ZIP entries with a corrupted data descriptor CRC", async () => {
  const result = await parseZip(makeZipWithDataDescriptor({ corruptCrc: true }));
  assert.match(result[0].error, /boundaries or local filename/);
});

test("rejects ZIP entries with a mismatched data descriptor compressed size", async () => {
  const result = await parseZip(makeZipWithDataDescriptor({ corruptSize: true }));
  assert.match(result[0].error, /boundaries or local filename/);
});

test("rejects ZIP entries with a mismatched data descriptor expanded size", async () => {
  const result = await parseZip(makeZipWithDataDescriptor({ corruptExpandedSize: true }));
  assert.match(result[0].error, /boundaries or local filename/);
});

test("rejects ZIP entries with mismatched local CRC and size metadata", async () => {
  const crcArchive = makeZip([{ name: "crc.txt", data: "payload" }]);
  new DataView(crcArchive.buffer).setUint32(14, 0, true);
  const crcResult = await parseZip(crcArchive);
  assert.match(crcResult[0].error, /boundaries or local filename/);

  const sizeArchive = makeZip([{ name: "size.txt", data: "payload" }]);
  new DataView(sizeArchive.buffer).setUint32(18, 1, true);
  const sizeResult = await parseZip(sizeArchive);
  assert.match(sizeResult[0].error, /boundaries or local filename/);
});

test("rejects malformed UTF-8 ZIP filenames when the UTF-8 flag is set", async () => {
  const archive = makeZip([{ name: "valid.txt", data: "payload" }]);
  const view = new DataView(archive.buffer);
  const centralOffset = view.getUint32(archive.length - 22 + 16, true);
  const nameLength = view.getUint16(centralOffset + 28, true);
  const invalidNameByte = 0xff;
  archive[30] = invalidNameByte;
  archive[centralOffset + 46] = invalidNameByte;
  view.setUint16(6, 0x0800, true);
  view.setUint16(centralOffset + 8, 0x0800, true);
  assert.throws(() => parseZip(archive), /invalid UTF-8/);
  assert.equal(nameLength, "valid.txt".length);
});

test("rejects ZIP entries with unsupported general-purpose flags", async () => {
  for (const flag of [0x0020, 0x2000]) {
    const archive = makeZip([{ name: "flags.txt", data: "payload" }]);
    const view = new DataView(archive.buffer);
    view.setUint16(6, flag, true);
    const centralOffset = view.getUint32(archive.length - 22 + 16, true);
    view.setUint16(centralOffset + 8, flag, true);
    const result = await parseZip(archive);
    assert.match(result[0].error, /unsupported general-purpose flags|Encrypted ZIP entries/);
  }
});

test("rejects ZIP entries with mismatched local compression metadata", async () => {
  const methodArchive = makeZip([{ name: "method.txt", data: "payload" }]);
  new DataView(methodArchive.buffer).setUint16(8, 8, true);
  const methodResult = await parseZip(methodArchive);
  assert.match(methodResult[0].error, /boundaries or local filename/);

  const flagsArchive = makeZip([{ name: "flags.txt", data: "payload" }]);
  new DataView(flagsArchive.buffer).setUint16(6, 1, true);
  const flagsResult = await parseZip(flagsArchive);
  assert.match(flagsResult[0].error, /boundaries or local filename/);
});

test("rejects ZIP entries whose uncompressed content fails CRC32 validation", async () => {
  const archive = makeZip([{ name: "check.txt", data: "original" }]);
  archive[30 + new TextEncoder().encode("check.txt").length] ^= 1;
  const result = await parseZip(archive);
  assert.match(result[0].error, /CRC32 checksum is invalid/);
});

test("decompresses a valid GZIP payload", async () => {
  const source = gzipSync(Buffer.from("gzip preview payload", "utf8"));
  const result = await decompressArchiveData(new Uint8Array(source), "gzip", 1024);
  assert.equal(new TextDecoder().decode(result), "gzip preview payload");
});

test("stops GZIP expansion when the configured output limit is exceeded", async () => {
  const source = gzipSync(Buffer.from("A".repeat(4096), "utf8"));
  await assert.rejects(() => decompressArchiveData(new Uint8Array(source), "gzip", 512), /safety limit/);
});

test("opens a TAR payload after bounded GZIP decompression (TGZ flow)", async () => {
  const tarBytes = makeTarEntry("inside.txt", "tgz content");
  const compressed = gzipSync(Buffer.from(tarBytes));
  const expanded = await decompressArchiveData(new Uint8Array(compressed), "gzip", 4096);
  const entries = parseTar(expanded);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].path, "inside.txt");
  assert.equal(new TextDecoder().decode(entries[0].data), "tgz content");
});

test("rejects a TAR archive that has no end-of-archive marker", () => {
  const complete = makeTarEntry("notes.txt", "hello");
  const archiveWithoutEndMarker = complete.slice(0, 1024);
  assert.throws(() => parseTar(archiveWithoutEndMarker), /missing its end marker/);
});

test("rejects Unix ZIP symbolic links instead of exposing their target as a file", async () => {
  const result = await parseZip(makeZip([{ name: "linked.txt", data: "target.txt", unixMode: 0o120777 }]));
  assert.equal(result.length, 1);
  assert.equal(result[0].data, undefined);
  assert.match(result[0].error, /symbolic links and special file entries/);
});

test("rejects Unix ZIP special files such as FIFOs", async () => {
  const result = await parseZip(makeZip([{ name: "pipe", data: "", unixMode: 0o010600 }]));
  assert.equal(result.length, 1);
  assert.equal(result[0].data, undefined);
  assert.match(result[0].error, /special file entries/);
});

test("rejects every TAR entry when paths are duplicated", () => {
  const archive = makeTarSequence(
    makeTarEntry("same.txt", "first"),
    makeTarEntry("same.txt", "second")
  );
  const result = parseTar(archive);
  assert.equal(result.length, 2);
  assert.equal(result[0].data, undefined);
  assert.equal(result[1].data, undefined);
  assert.match(result[0].error, /all entries with this path were rejected/);
  assert.match(result[1].error, /all entries with this path were rejected/);
});

test("does not expose TAR hard links as downloadable files", () => {
  const result = parseTar(makeTarEntry("linked-file", "target.txt", "1"));
  assert.equal(result[0].data, undefined);
  assert.match(result[0].error, /links, metadata extensions and special entries/);
});

test("applies a PAX extended path to the following TAR entry", () => {
  const longPath = "chapters/2026/very-long-book-chapter-name.txt";
  const archive = makeTarSequence(
    makeTarEntry("PaxHeader", new TextDecoder().decode(makePaxPathRecord(longPath)), "x"),
    makeTarEntry("short.txt", "pax content")
  );
  const result = parseTar(archive);
  assert.equal(result.length, 1);
  assert.equal(result[0].path, longPath);
  assert.equal(new TextDecoder().decode(result[0].data), "pax content");
});

test("applies a GNU long-name extension to the following TAR entry", () => {
  const longPath = "chapters/2026/gnu-long-book-chapter-name.txt";
  const archive = makeTarSequence(
    makeTarEntry("././@LongLink", longPath + String.fromCharCode(0), "L"),
    makeTarEntry("short.txt", "gnu content")
  );
  const result = parseTar(archive);
  assert.equal(result.length, 1);
  assert.equal(result[0].path, longPath);
  assert.equal(new TextDecoder().decode(result[0].data), "gnu content");
});

test("rejects malformed TAR PAX record boundaries", () => {
  const malformed = new TextEncoder().encode("99 path=unsafe.txt\n");
  const archive = makeTarSequence(
    makeTarEntry("PaxHeader", new TextDecoder().decode(malformed), "x"),
    makeTarEntry("short.txt", "payload")
  );
  assert.throws(() => parseTar(archive), /PAX metadata record exceeds its declared boundary/);
});


test("creates a ZIP that the safe parser can read, including UTF-8 paths", async () => {
  const original = new TextEncoder().encode("updated archive content");
  const archive = createZip([{ path: "docs/नोट्स.txt", data: original }]);
  const parsed = await parseZip(archive);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].path, "docs/नोट्स.txt");
  assert.deepEqual(parsed[0].data, original);
});

test("refuses unsafe or duplicate paths when creating ZIP output", () => {
  const data = new TextEncoder().encode("x");
  assert.throws(() => createZip([{ path: "../outside.txt", data }]), /unsafe path/);
  assert.throws(() => createZip([{ path: "same.txt", data }, { path: "same.txt", data }]), /Duplicate file paths/);
});

test("refuses ZIP output with missing entry data", () => {
  assert.throws(() => createZip([{ path: "missing.txt" }]), /unavailable data/);
});


test("creates a TAR archive that the safe parser can read", () => {
  const original = new TextEncoder().encode("TAR rebuilt content");
  const archive = createTar([{ path: "docs/notes.txt", data: original }]);
  const parsed = parseTar(archive);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].path, "docs/notes.txt");
  assert.deepEqual(parsed[0].data, original);
});

test("creates TAR entries with long USTAR prefix paths", () => {
  const path = "reports/2026/" + "a".repeat(90) + "/notes.txt";
  const archive = createTar([{ path, data: new TextEncoder().encode("long path") }]);
  const parsed = parseTar(archive);
  assert.equal(parsed[0].path, path);
});

test("rejects TAR paths that exceed USTAR path limits", () => {
  const path = "a".repeat(101) + "/" + "b".repeat(156);
  assert.throws(() => createTar([{ path, data: new Uint8Array([1]) }]), /USTAR filename and prefix limits/);
});

test("refuses unsafe and duplicate TAR entries", () => {
  const data = new TextEncoder().encode("x");
  assert.throws(() => createTar([{ path: "../outside.txt", data }]), /unsafe path/);
  assert.throws(() => createTar([{ path: "same.txt", data }, { path: "same.txt", data }]), /Duplicate file paths/);
});

test("gzip-compresses rebuilt TAR data and can decompress it again", async () => {
  const tar = createTar([{ path: "inside.txt", data: new TextEncoder().encode("gzip round trip") }]);
  const compressed = await compressArchiveData(tar, "gzip", 1024 * 1024);
  const expanded = await decompressArchiveData(compressed, "gzip", 1024 * 1024);
  const parsed = parseTar(expanded);
  assert.equal(new TextDecoder().decode(parsed[0].data), "gzip round trip");
});


test("detects RAR4 and RAR5 signatures without extracting archive data", () => {
  assert.equal(detectArchiveSignature(new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00]), "rar"), "RAR4");
  assert.equal(detectArchiveSignature(new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]), "rar"), "RAR5");
});

test("detects 7Z signature and rejects mismatched signatures", () => {
  assert.equal(detectArchiveSignature(new Uint8Array([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]), "7z"), "7Z");
  assert.equal(detectArchiveSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), "7z"), "unknown");
  assert.equal(detectArchiveSignature(new Uint8Array([0x00]), "rar"), "unknown");
});
