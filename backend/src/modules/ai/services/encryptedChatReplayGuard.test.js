import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { isReplayRequest } from "./encryptedChatReplayGuard.js";

function createPayload(overrides = {}) {
  return {
    version: 1,
    iv: "test-iv",
    ciphertext: "test-ciphertext",
    tag: "test-tag",
    ...overrides,
  };
}

test("accepts an encrypted request the first time", () => {
  const sessionId = `session-first-${randomUUID()}`;

  assert.equal(
    isReplayRequest(sessionId, createPayload()),
    false,
  );
});

test("rejects the same encrypted envelope again in the same session", () => {
  const sessionId = `session-replay-${randomUUID()}`;
  const payload = createPayload();

  assert.equal(isReplayRequest(sessionId, payload), false);
  assert.equal(isReplayRequest(sessionId, payload), true);
});

test("does not treat the same envelope in another session as a replay", () => {
  const payload = createPayload();

  assert.equal(
    isReplayRequest(`session-a-${randomUUID()}`, payload),
    false,
  );
  assert.equal(
    isReplayRequest(`session-b-${randomUUID()}`, payload),
    false,
  );
});

test("treats a changed encrypted envelope as a new request", () => {
  const sessionId = `session-changed-${randomUUID()}`;

  assert.equal(isReplayRequest(sessionId, createPayload()), false);
  assert.equal(
    isReplayRequest(
      sessionId,
      createPayload({ ciphertext: "different-ciphertext" }),
    ),
    false,
  );
});
