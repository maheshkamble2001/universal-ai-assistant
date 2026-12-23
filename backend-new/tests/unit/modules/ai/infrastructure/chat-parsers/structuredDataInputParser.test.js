import test from "node:test";
import assert from "node:assert/strict";
import { parseStructuredDataInput } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/structuredDataInputParser.js";

test("parses JSON and XML data URLs with sanitized file names", () => {
  const jsonBytes = Buffer.from("{\\"ok\\":true}");
  const json = parseStructuredDataInput({
    fileName: "../unsafe name.json",
    dataUrl: "data:application/json;base64," + jsonBytes.toString("base64"),
  }, 0);
  assert.equal(json.fileName, "____unsafe_name.json");
  assert.equal(json.extension, ".json");
  assert.equal(json.mimeType, "application/json");
  assert.equal(json.isJson, true);
  assert.equal(json.isXml, false);
  assert.equal(json.isBase64Valid, true);
  assert.deepEqual(json.bytes, jsonBytes);

  const xmlBytes = Buffer.from("<root/>");
  const xml = parseStructuredDataInput({
    fileName: "feed.xml",
    dataUrl: "data:text/xml;base64," + xmlBytes.toString("base64"),
  }, 1);
  assert.equal(xml.extension, ".xml");
  assert.equal(xml.isJson, false);
  assert.equal(xml.isXml, true);
  assert.equal(xml.isBase64Valid, true);
});

test("preserves invalid data URL and extension/MIME mismatch signals", () => {
  const invalid = parseStructuredDataInput({ fileName: "bad.json", dataUrl: "data:text/plain;base64,QQ==" }, 0);
  assert.equal(invalid.hasSupportedDataUrl, false);
  assert.equal(invalid.isBase64Valid, false);
  assert.equal(invalid.isJson, false);

  const mismatch = parseStructuredDataInput({
    fileName: "feed.json",
    dataUrl: "data:text/xml;base64," + Buffer.from("<root/>").toString("base64"),
  }, 0);
  assert.equal(mismatch.hasSupportedDataUrl, true);
  assert.equal(mismatch.isJson, false);
  assert.equal(mismatch.isXml, false);
});

test("rejects malformed Base64 payloads without throwing", () => {
  const parsed = parseStructuredDataInput({ fileName: "data.json", dataUrl: "data:application/json;base64,not-base64!" }, 0);
  assert.equal(parsed.hasSupportedDataUrl, false);
  assert.equal(parsed.bytes.length, 0);
  assert.equal(parsed.isBase64Valid, false);
});
