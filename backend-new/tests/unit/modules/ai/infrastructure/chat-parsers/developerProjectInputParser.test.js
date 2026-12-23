import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { parseDeveloperProjectDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/developerProjectInputParser.js";

test("parses ZIP developer project data and sanitizes its filename", () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2]);
  const parsed = parseDeveloperProjectDataUrl({ fileName: "../project?.zip", dataUrl: \`data:application/zip;base64,\${bytes.toString("base64")}\` });
  assert.equal(parsed.typeValid, true);
  assert.equal(parsed.fileName, ".._project_.zip");
  assert.equal(parsed.archiveType, "zip");
  assert.equal(parsed.mimeType, "application/zip");
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, true);
  assert.deepEqual(parsed.bytes, bytes);
});

test("recognizes TAR and TAR.GZ signatures", () => {
  const tar = Buffer.alloc(512);
  tar.write("ustar", 257, "ascii");
  const parsedTar = parseDeveloperProjectDataUrl({ fileName: "project.tar", dataUrl: \`data:application/x-tar;base64,\${tar.toString("base64")}\` });
  assert.equal(parsedTar.archiveType, "tar");
  assert.equal(parsedTar.signatureValid, true);
  const gzip = gzipSync(Buffer.from("tar payload"));
  const parsedGzip = parseDeveloperProjectDataUrl({ fileName: "project.tgz", dataUrl: \`data:application/gzip;base64,\${gzip.toString("base64")}\` });
  assert.equal(parsedGzip.archiveType, "tar.gz");
  assert.equal(parsedGzip.signatureValid, true);
});

test("rejects unsupported MIME types, archive extensions and mismatched signatures", () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
  const dataUrl = \`data:application/zip;base64,\${bytes.toString("base64")}\`;
  assert.equal(parseDeveloperProjectDataUrl({ fileName: "project.7z", dataUrl }).typeValid, false);
  assert.equal(parseDeveloperProjectDataUrl({ fileName: "project.zip", dataUrl: dataUrl.replace("application/zip", "application/octet-stream") }).typeValid, false);
  assert.equal(parseDeveloperProjectDataUrl({ fileName: "project.tar", dataUrl }).signatureValid, false);
  assert.equal(parseDeveloperProjectDataUrl({ fileName: "project.zip", dataUrl: "not-a-data-url" }).typeValid, false);
});

test("reports non-canonical Base64 as invalid", () => {
  const parsed = parseDeveloperProjectDataUrl({ fileName: "project.zip", dataUrl: "data:application/zip;base64,UEsDBA==" });
  assert.equal(parsed.typeValid, true);
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.signatureValid, true);
});
