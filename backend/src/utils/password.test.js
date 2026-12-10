import test from "node:test";
import assert from "node:assert/strict";
import bcryptjs from "bcryptjs";

import { hashPassword, verifyPassword } from "./password.js";

test("hashPassword creates a bcrypt hash that verifies", async () => {
  const password = "Test-Password-123!";
  const hash = await hashPassword(password);

  assert.match(hash, /^\$2[aby]\$/);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword("Wrong-Password-123!", hash), false);
});

test("verifyPassword accepts existing bcryptjs hashes", async () => {
  const password = "Existing-Password-123!";
  const legacyHash = await bcryptjs.hash(password, 4);

  assert.equal(await verifyPassword(password, legacyHash), true);
});

test("hashPassword rejects passwords outside the supported policy", async () => {
  await assert.rejects(() => hashPassword("short"));
  await assert.rejects(() => hashPassword("a".repeat(73)));
  await assert.rejects(() => hashPassword(null));
});

test("verifyPassword safely rejects missing and oversized input", async () => {
  assert.equal(await verifyPassword("", "$2b$12$invalid"), false);
  assert.equal(await verifyPassword("a".repeat(73), "$2b$12$invalid"), false);
  assert.equal(await verifyPassword(null, "$2b$12$invalid"), false);
});
