import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDeveloperRelativePath } from "../../../../../../src/modules/ai/infrastructure/chat-parsers/developerFileParser.js";

test("normalizes Windows separators while preserving safe project-relative paths", () => {
  assert.equal(normalizeDeveloperRelativePath("src.js", "src\\utils\\src.js"), "src/utils/src.js");
});

test("falls back to the sanitized file name for traversal and absolute paths", () => {
  assert.equal(normalizeDeveloperRelativePath("safe.js", "../secret.js"), "safe.js");
  assert.equal(normalizeDeveloperRelativePath("safe.js", "/etc/passwd"), "safe.js");
  assert.equal(normalizeDeveloperRelativePath("safe.js", "C:\\Windows\\system.ini"), "safe.js");
});

test("rejects unsafe path segments and bounds accepted relative paths", () => {
  assert.equal(normalizeDeveloperRelativePath("safe.js", "src/<bad>.js"), "safe.js");
  const longSafePath = `${"a".repeat(100)}/${"b".repeat(100)}/${"c".repeat(40)}`;
  assert.equal(longSafePath.length, 242);
  assert.equal(normalizeDeveloperRelativePath("safe.js", longSafePath), longSafePath.slice(0, 240));
  assert.equal(normalizeDeveloperRelativePath("safe.js", ""), "safe.js");
});
