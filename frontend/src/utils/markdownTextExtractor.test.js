import test from "node:test";
import assert from "node:assert/strict";
import { extractMarkdownText } from "./markdownTextExtractor.js";

function markdownFile(name, content) {
  const bytes = new TextEncoder().encode(content);
  return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.buffer };
}

test("rejects unsupported file extensions", async () => {
  await assert.rejects(extractMarkdownText(markdownFile("notes.txt", "hello")), /Choose a .md or .markdown/);
});

test("rejects files larger than 5 MB before reading", async () => {
  let read = false;
  await assert.rejects(extractMarkdownText({
    name: "large.md",
    size: 5 * 1024 * 1024 + 1,
    arrayBuffer: async () => { read = true; return new ArrayBuffer(0); },
  }), /between 1 byte and 5 MB/);
  assert.equal(read, false);
});

test("rejects empty Markdown documents", async () => {
  await assert.rejects(extractMarkdownText(markdownFile("empty.md", "  \n ")), /Markdown file is empty/);
});

test("extracts readable text while preserving code and removing Markdown syntax", async () => {
  const result = await extractMarkdownText(markdownFile("guide.md", [
    "# Getting Started",
    "",
    "Read **the guide** and [API docs](https://example.com/docs).",
    "- First item",
    "- Second item",
    "",
    "```js",
    "const answer = 42;",
    "```",
    "",
    "<script>alert('ignored')</script>",
    "Safe &amp; sound",
  ].join("\n")));
  assert.match(result, /Getting Started/);
  assert.match(result, /the guide and API docs/);
  assert.match(result, /First item/);
  assert.match(result, /const answer = 42;/);
  assert.doesNotMatch(result, /alert|https:\/\/example\.com/);
  assert.match(result, /Safe & sound/);
});

test("rejects invalid UTF-8 content", async () => {
  await assert.rejects(extractMarkdownText({
    name: "invalid.md",
    size: 2,
    arrayBuffer: async () => new Uint8Array([0xc3, 0x28]).buffer,
  }), /valid UTF-8/);
});
