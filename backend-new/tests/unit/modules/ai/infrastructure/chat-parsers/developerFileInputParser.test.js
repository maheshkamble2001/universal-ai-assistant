import test from "node:test";
import assert from "node:assert/strict";
import { parseDeveloperFileDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/developerFileInputParser.js";

const dataUrl = (value) => "data:application/octet-stream;base64," + Buffer.from(value).toString("base64");

test("parses supported source files and preserves safe relative paths", () => {
  const parsed = parseDeveloperFileDataUrl({
    fileName: "App.jsx",
    relativePath: "src/components/App.jsx",
    dataUrl: dataUrl("export default 1;"),
  }, 0);
  assert.equal(parsed.typeValid, true);
  assert.equal(parsed.isBase64Valid, true);
  assert.equal(parsed.fileName, "App.jsx");
  assert.equal(parsed.safeRelativePath, "src/components/App.jsx");
  assert.equal(parsed.bytes.toString("utf8"), "export default 1;");
});

test("accepts supported extensionless developer filenames", () => {
  for (const fileName of ["Dockerfile", "Makefile", "LICENSE", ".gitignore"]) {
    const parsed = parseDeveloperFileDataUrl({ fileName, dataUrl: dataUrl("content") });
    assert.equal(parsed.typeValid, true, fileName);
  }
});

test("rejects unsupported, secret and malformed developer file inputs", () => {
  for (const fileName of ["image.png", ".env", ".env.production", "server.private-key", "tls.pem"]) {
    const parsed = parseDeveloperFileDataUrl({ fileName, dataUrl: dataUrl("content") });
    assert.equal(parsed.typeValid, false, fileName);
  }
  const malformed = parseDeveloperFileDataUrl({ fileName: "main.js", dataUrl: "data:text/plain;base64,QQ==" });
  assert.equal(malformed.typeValid, false);
  assert.equal(malformed.isBase64Valid, false);
});

test("rejects empty and non-canonical Base64 while preserving type validation", () => {
  const empty = parseDeveloperFileDataUrl({ fileName: "main.js", dataUrl: "data:application/octet-stream;base64," });
  assert.equal(empty.typeValid, false);
  assert.equal(empty.isBase64Valid, false);

  const invalid = parseDeveloperFileDataUrl({ fileName: "main.js", dataUrl: "data:application/octet-stream;base64,QQ" });
  assert.equal(invalid.typeValid, true);
  assert.equal(invalid.isBase64Valid, false);
});

test("sanitizes filenames and falls back from unsafe relative paths", () => {
  const parsed = parseDeveloperFileDataUrl({
    fileName: "../main file.js",
    relativePath: "../outside.js",
    dataUrl: dataUrl("x"),
  }, 2);
  assert.equal(parsed.fileName, ".._main_file.js");
  assert.equal(parsed.safeRelativePath, ".._main_file.js");
  const fallback = parseDeveloperFileDataUrl({ dataUrl: dataUrl("x") }, 3);
  assert.equal(fallback.fileName, "source-4");
  assert.equal(fallback.safeRelativePath, "source-4");
});
