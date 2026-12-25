import test from "node:test";
import assert from "node:assert/strict";
import { createFileTypeDetectionUtility } from "./fileTypeDetectionUtility.js";

const detector = createFileTypeDetectionUtility();

test("detects supported types from file extensions and routes to existing parsers", () => {
  const cases = [
    ["main.ts", "export const value = 1;", "source-code", "developer-source-parser"],
    ["notes.md", "# Notes", "document", "document-parser"],
    ["records.csv", "id,name\\n1,Ada", "spreadsheet", "spreadsheet-parser"],
    ["settings.json", "{\\\"enabled\\\":true}", "structured-data", "structured-data-parser"],
    ["bundle.zip", "not a real zip", "archive", "zip-extraction"]
  ];
  for (const [fileName, content, category, parser] of cases) {
    const result = detector.detect({ fileName, bytes: Buffer.from(content) });
    assert.equal(result.category, category);
    assert.equal(result.parser, parser);
    assert.equal(result.supportedForExtraction, true);
  }
});

test("prefers strong file signatures over misleading extensions", () => {
  const result = detector.detect({ fileName: "invoice.txt", bytes: Buffer.from("%PDF-1.7\\nbody") });
  assert.equal(result.category, "document");
  assert.equal(result.mimeType, "application/pdf");
  assert.equal(result.confidence, "signature");
  assert.equal(result.extensionMismatch, true);
});

test("detects common image, audio and video signatures", () => {
  assert.equal(detector.detect({ fileName: "x.bin", bytes: Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]) }).mimeType, "image/png");
  assert.equal(detector.detect({ fileName: "x.bin", bytes: Buffer.from("ID3") }).category, "audio");
  assert.equal(detector.detect({ fileName: "x.bin", bytes: Buffer.from([0,0,0,12,0x66,0x74,0x79,0x70,0x69,0x73,0x6f,0x6d]) }).category, "video");
});

test("detects UTF-8 text and rejects unknown binary content", () => {
  assert.equal(detector.detect({ fileName: "README", bytes: Buffer.from("hello world") }).category, "text");
  assert.equal(detector.detect({ fileName: "unknown.bin", bytes: Buffer.from([0, 255, 0, 1]) }).category, "binary");
});

test("requires a file name and Buffer input", () => {
  assert.throws(() => detector.detect({ bytes: Buffer.alloc(0) }), /file name is required/);
  assert.throws(() => detector.detect({ fileName: "a.txt", bytes: "text" }), /Buffer/);
});
