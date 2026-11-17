import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_MESSAGE_LENGTH,
  validateConversationId,
  validateMessage,
  validateResponseLanguage,
} from "../../src/modules/ai/validators/chatRequest.js";

test("validateResponseLanguage defaults nullish values to auto", () => {
  assert.deepEqual(validateResponseLanguage(undefined), {
    valid: true,
    language: "auto",
  });
  assert.deepEqual(validateResponseLanguage(null), {
    valid: true,
    language: "auto",
  });
});

test("validateResponseLanguage accepts each supported language", () => {
  for (const language of ["auto", "en", "mr", "hi"]) {
    assert.deepEqual(validateResponseLanguage(language), {
      valid: true,
      language,
    });
  }
});

test("validateResponseLanguage rejects unsupported values", () => {
  for (const value of ["", "fr", "EN", " en ", 1, true, {}]) {
    assert.deepEqual(validateResponseLanguage(value), {
      valid: false,
      language: null,
    });
  }
});

test("validateMessage accepts non-empty trimmed messages within the limit", () => {
  assert.equal(validateMessage("hello"), true);
  assert.equal(validateMessage("  hello \n"), true);
  assert.equal(validateMessage("x".repeat(MAX_MESSAGE_LENGTH)), true);
  assert.equal(
    validateMessage(` ${"x".repeat(MAX_MESSAGE_LENGTH)} `),
    true,
  );
});

test("validateMessage rejects empty, whitespace-only, oversized, and non-string values", () => {
  assert.equal(validateMessage(""), false);
  assert.equal(validateMessage(" \t\n "), false);
  assert.equal(validateMessage("x".repeat(MAX_MESSAGE_LENGTH + 1)), false);
  assert.equal(validateMessage(1), false);
  assert.equal(validateMessage(null), false);
});

test("validateConversationId treats nullish values as no conversation", () => {
  assert.deepEqual(validateConversationId(undefined), {
    valid: true,
    id: null,
  });
  assert.deepEqual(validateConversationId(null), {
    valid: true,
    id: null,
  });
});

test("validateConversationId accepts positive safe integers after Number coercion", () => {
  for (const [rawId, id] of [
    [1, 1],
    [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
    ["7", 7],
    ["1e2", 100],
    [true, 1],
    [["7"], 7],
  ]) {
    assert.deepEqual(validateConversationId(rawId), {
      valid: true,
      id,
    });
  }
});

test("validateConversationId rejects non-positive, fractional, unsafe, and non-numeric values", () => {
  for (const rawId of [
    0,
    false,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    "9007199254740992",
    "not-an-id",
    "",
    " ",
    [],
    ["1", "2"],
  ]) {
    assert.deepEqual(validateConversationId(rawId), {
      valid: false,
      id: null,
    });
  }
});
