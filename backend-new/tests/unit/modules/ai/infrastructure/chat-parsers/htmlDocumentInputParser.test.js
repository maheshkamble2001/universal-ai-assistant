import test from "node:test";
import assert from "node:assert/strict";
import { parseHtmlDocumentDataUrl } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/htmlDocumentInputParser.js";

const html = Buffer.from("<!doctype html><title>Example</title><p>Hello</p>").toString("base64");

test("parses valid HTML and XHTML data URLs with sanitized filenames", () => {
  const parsed = parseHtmlDocumentDataUrl({ dataUrl: \`data:text/html;base64,\${html}\`, fileName: "my page.html" });
  assert.equal(parsed.typeValid, true);
  assert.equal(parsed.dataValid, true);
  assert.equal(parsed.fileName, "my_page.html");
  assert.equal(parsed.mimeType, "text/html");
  assert.equal(parsed.bytes.toString("utf8"), "<!doctype html><title>Example</title><p>Hello</p>");
});

test("rejects unsupported MIME types and extensions", () => {
  const parsed = parseHtmlDocumentDataUrl({ dataUrl: \`data:text/plain;base64,\${html}\`, fileName: "page.txt" });
  assert.equal(parsed.typeValid, false);
  assert.equal(parsed.dataValid, false);
});

test("rejects malformed Base64 and null-byte payloads", () => {
  const malformed = parseHtmlDocumentDataUrl({ dataUrl: "data:text/html;base64,%%%=", fileName: "page.html" });
  assert.equal(malformed.typeValid, false);
  assert.equal(malformed.dataValid, false);
  const withNull = Buffer.from("<html>\\0</html>").toString("base64");
  const parsed = parseHtmlDocumentDataUrl({ dataUrl: \`data:text/html;base64,\${withNull}\`, fileName: "page.html" });
  assert.equal(parsed.typeValid, true);
  assert.equal(parsed.dataValid, false);
});

test("uses the indexed default filename", () => {
  const parsed = parseHtmlDocumentDataUrl({ dataUrl: \`data:application/xhtml+xml;base64,\${html}\` }, 2);
  assert.equal(parsed.fileName, "web-document-3.html");
  assert.equal(parsed.typeValid, true);
  assert.equal(parsed.dataValid, true);
});
