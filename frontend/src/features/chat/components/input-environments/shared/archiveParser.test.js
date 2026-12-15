import test from "node:test";
import assert from "node:assert/strict";
import { parseTar, safePath } from "./archiveParser.js";

function makeTarEntry(name, data = "", type = "0") {
  const payload = new TextEncoder().encode(data);
  const header = new Uint8Array(512);
  const write = (offset, length, value) => header.set(new TextEncoder().encode(value).subarray(0, length), offset);
  write(0, 100, name);
  write(100, 8, "0000644\\0");
  write(108, 8, "0000000\\0");
  write(116, 8, "0000000\\0");
  write(124, 12, payload.length.toString(8).padStart(11, "0") + "\\0");
  write(136, 12, "00000000000\\0");
  header.fill(32, 148, 156);
  write(156, 1, type);
  write(257, 6, "ustar\\0");
  write(263, 2, "00");
  let checksum = 0;
  for (const byte of header) checksum += byte;
  write(148, 8, checksum.toString(8).padStart(6, "0") + "\\0 ");
  const padded = new Uint8Array(Math.ceil(payload.length / 512) * 512);
  padded.set(payload);
  const archive = new Uint8Array(512 + padded.length + 1024);
  archive.set(header);
  archive.set(padded, 512);
  return archive;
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
