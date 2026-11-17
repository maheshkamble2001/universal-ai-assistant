import assert from "node:assert/strict";
import test from "node:test";

import { isReplayRequest } from "../../src/modules/ai/services/encryptedChatReplayGuard.js";

const payload = (value) => ({
  version: 1,
  iv: `iv-${value}`,
  ciphertext: `ciphertext-${value}`,
  tag: `tag-${value}`,
});

test("evicts the oldest entry when the replay map reaches capacity", () => {
  const capacity = 10000;
  const oldest = {
    sessionId: "capacity-session-0",
    encryptedPayload: payload(0),
  };
  const latest = {
    sessionId: `capacity-session-${capacity - 1}`,
    encryptedPayload: payload(capacity - 1),
  };

  for (let index = 0; index < capacity; index += 1) {
    assert.equal(
      isReplayRequest(`capacity-session-${index}`, payload(index)),
      false,
    );
  }

  assert.equal(
    isReplayRequest(latest.sessionId, latest.encryptedPayload),
    true,
  );
  assert.equal(
    isReplayRequest("capacity-overflow-session", payload("overflow")),
    false,
  );
  assert.equal(
    isReplayRequest(oldest.sessionId, oldest.encryptedPayload),
    false,
  );
  assert.equal(
    isReplayRequest(latest.sessionId, latest.encryptedPayload),
    true,
  );
});

test("accepts a first request and rejects an identical replay", () => {
  const sessionId = "first-request-session";
  const encryptedPayload = payload("first");

  assert.equal(isReplayRequest(sessionId, encryptedPayload), false);
  assert.equal(isReplayRequest(sessionId, encryptedPayload), true);
});

test("treats identical payloads in different sessions independently", () => {
  const encryptedPayload = payload("multiple-sessions");

  assert.equal(isReplayRequest("session-one", encryptedPayload), false);
  assert.equal(isReplayRequest("session-two", encryptedPayload), false);
  assert.equal(isReplayRequest("session-one", encryptedPayload), true);
  assert.equal(isReplayRequest("session-two", encryptedPayload), true);
});

test("treats different encrypted payloads in one session independently", () => {
  const firstPayload = payload("payload-one");
  const secondPayload = payload("payload-two");

  assert.equal(isReplayRequest("payload-session", firstPayload), false);
  assert.equal(isReplayRequest("payload-session", secondPayload), false);
  assert.equal(isReplayRequest("payload-session", firstPayload), true);
  assert.equal(isReplayRequest("payload-session", secondPayload), true);
});

test("fingerprints only the encrypted envelope fields", () => {
  const firstPayload = {
    ...payload("same-envelope"),
    ignored: "first value",
  };
  const secondPayload = {
    ...payload("same-envelope"),
    ignored: "different value",
  };

  assert.equal(isReplayRequest("fingerprint-session", firstPayload), false);
  assert.equal(isReplayRequest("fingerprint-session", secondPayload), true);
});

test("expires entries at the five-minute replay window boundary", () => {
  const realDateNow = Date.now;
  let now = realDateNow();
  Date.now = () => now;

  try {
    const sessionId = "expiry-session";
    const encryptedPayload = payload("expires");

    assert.equal(isReplayRequest(sessionId, encryptedPayload), false);

    now += 5 * 60 * 1000 - 1;
    assert.equal(isReplayRequest(sessionId, encryptedPayload), true);

    now += 1;
    assert.equal(isReplayRequest(sessionId, encryptedPayload), false);
  } finally {
    Date.now = realDateNow;
  }
});
