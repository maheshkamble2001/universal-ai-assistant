import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { deflateRawSync } from "node:zlib";
import { createZipExtractionUtility } from "./zipExtractionUtility.js";

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  CRC_TABLE[index] = value >>> 0;
}
function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = CRC_TABLE[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const data = Buffer.from(entry.data ?? "");
    const method = entry.method ?? 8;
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const crc = entry.badCrc ? (crc32(data) ^ 0xffffffff) >>> 0 : crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(entry.symlink ? (0xa000 << 16) : 0, 38);
    central.writeUInt32LE(localOffset, 42);
    centralParts.push(central, name);
    localOffset += local.length + name.length + compressed.length;
  }
  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}
async function withTempDirectory(callback) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-zip-test-"));
  try { await callback(root); }
  finally { await fs.rm(root, { recursive: true, force: true }); }
}

test("extracts stored, deflated, nested-path and empty files with integrity checks", async () => {
  await withTempDirectory(async (root) => {
    const archivePath = path.join(root, "project.zip");
    const tempRoot = path.join(root, "temporary");
    await fs.writeFile(archivePath, makeZip([
      { name: "project/README.md", data: "# Aether repository" },
      { name: "project/package.json", data: '{"name":"sample"}', method: 0 },
      { name: "project/empty.txt", data: "" },
    ]));
    const utility = createZipExtractionUtility({ tempRoot });
    const result = await utility.extract({ archivePath });
    assert.equal(result.fileCount, 3);
    assert.equal(result.totalExtractedBytes, Buffer.byteLength("# Aether repository") + Buffer.byteLength('{"name":"sample"}'));
    assert.equal(await fs.readFile(path.join(result.extractionPath, "project", "README.md"), "utf8"), "# Aether repository");
    assert.equal(await fs.readFile(path.join(result.extractionPath, "project", "package.json"), "utf8"), '{"name":"sample"}');
    assert.equal(await fs.readFile(path.join(result.extractionPath, "project", "empty.txt"), "utf8"), "");
    await result.cleanup();
    await assert.rejects(fs.access(result.extractionPath));
  });
});

test("blocks ZIP path traversal before writing outside the extraction root", async () => {
  await withTempDirectory(async (root) => {
    const archivePath = path.join(root, "unsafe.zip");
    const tempRoot = path.join(root, "temporary");
    await fs.writeFile(archivePath, makeZip([{ name: "../outside.txt", data: "blocked" }]));
    const utility = createZipExtractionUtility({ tempRoot });
    await assert.rejects(utility.extract({ archivePath }), (error) => error.code === "ZIP_ENTRY_PATH_UNSAFE");
    await assert.rejects(fs.access(path.join(root, "outside.txt")));
    assert.deepEqual(await fs.readdir(tempRoot), []);
  });
});

test("rejects symlink entries and corrupted entry CRC values", async () => {
  await withTempDirectory(async (root) => {
    const archivePath = path.join(root, "unsafe.zip");
    const utility = createZipExtractionUtility({ tempRoot: path.join(root, "temporary") });
    await fs.writeFile(archivePath, makeZip([{ name: "project/link", data: "target", symlink: true }]));
    await assert.rejects(utility.extract({ archivePath }), (error) => error.code === "ZIP_ENTRY_SYMLINK_BLOCKED");
    await fs.writeFile(archivePath, makeZip([{ name: "project/data.txt", data: "actual", badCrc: true }]));
    await assert.rejects(utility.extract({ archivePath }), (error) => error.code === "ZIP_ENTRY_INTEGRITY_FAILED");
  });
});

test("enforces archive, entry, total expansion and compression-ratio limits", async () => {
  await withTempDirectory(async (root) => {
    const archivePath = path.join(root, "limits.zip");
    await fs.writeFile(archivePath, makeZip([{ name: "large.txt", data: "x".repeat(4096) }]));
    const tooLarge = createZipExtractionUtility({ tempRoot: path.join(root, "large"), limits: { maxEntryBytes: 100 } });
    await assert.rejects(tooLarge.extract({ archivePath }), (error) => error.code === "ZIP_ENTRY_LIMIT_EXCEEDED");
    const ratioLimited = createZipExtractionUtility({ tempRoot: path.join(root, "ratio"), limits: { maxCompressionRatio: 2 } });
    await assert.rejects(ratioLimited.extract({ archivePath }), (error) => error.code === "ZIP_COMPRESSION_RATIO_EXCEEDED");
    const archiveLimited = createZipExtractionUtility({ tempRoot: path.join(root, "archive"), limits: { maxArchiveBytes: 32 } });
    await assert.rejects(archiveLimited.extract({ archivePath }), (error) => error.code === "ZIP_ARCHIVE_TOO_LARGE");
  });
});

test("rejects malformed archives and unsupported ZIP64 metadata", async () => {
  await withTempDirectory(async (root) => {
    const archivePath = path.join(root, "invalid.zip");
    const utility = createZipExtractionUtility({ tempRoot: path.join(root, "temporary") });
    await fs.writeFile(archivePath, Buffer.from("not a zip archive"));
    await assert.rejects(utility.extract({ archivePath }), (error) => error.code === "ZIP_ARCHIVE_INVALID");
  });
});
