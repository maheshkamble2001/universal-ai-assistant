import test from "node:test";
import assert from "node:assert/strict";
import { createKnowledgeSourceOptions } from "./knowledgeSourceAdapter.js";

test("adapts extracted PDF, HTML and editable text attachments", () => {
  const sources = createKnowledgeSourceOptions({
    documents: [{ fileName: "manual.pdf", extractedText: "PDF content" }, { fileName: "scan.docx" }],
    htmlDocuments: [{ fileName: "guide.html", extractedText: "Web page content" }],
    textDocuments: [{ fileName: "notes.md", textContent: "Markdown content" }]
  });
  assert.deepEqual(sources.map((item) => [item.title, item.sourceType, item.sourceText]), [
    ["manual.pdf", "DOCUMENT", "PDF content"],
    ["guide.html", "WEBPAGE", "Web page content"],
    ["notes.md", "TEXT", "Markdown content"]
  ]);
});

test("does not decode binary attachments or include empty text", () => {
  assert.deepEqual(createKnowledgeSourceOptions({ documents: [{ fileName: "scan.pdf", dataUrl: "data:application/pdf;base64,AAAA" }, { fileName: "empty.txt", extractedText: "  " }] }), []);
});

test("marks source text above the API limit as unsupported", () => {
  const [source] = createKnowledgeSourceOptions({ textDocuments: [{ fileName: "long.txt", textContent: "x".repeat(60001) }] });
  assert.equal(source.supported, false);
});
