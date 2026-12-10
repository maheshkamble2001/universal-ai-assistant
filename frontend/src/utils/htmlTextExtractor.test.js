import test from "node:test";
import assert from "node:assert/strict";
import { extractHtmlText } from "./htmlTextExtractor.js";

test("rejects unsupported file extensions", async () => {
  await assert.rejects(extractHtmlText({ name: "notes.txt", size: 10 }), /Choose an .html or .htm/);
});

test("rejects files larger than 5 MB before reading", async () => {
  let read = false;
  await assert.rejects(extractHtmlText({ name: "large.html", size: 5 * 1024 * 1024 + 1, text: async () => { read = true; return "<p>large</p>"; } }), /between 1 byte and 5 MB/);
  assert.equal(read, false);
});

test("rejects empty HTML input", async () => {
  await assert.rejects(extractHtmlText({ name: "empty.html", size: 1, text: async () => "   " }), /empty or exceeds the 5 MB limit/);
});
