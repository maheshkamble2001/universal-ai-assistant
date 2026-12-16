import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_USER_PREFERENCES, validateUserPreferences } from "./userSettingsValidation.js";

test("personal preference defaults are safe and administrator-managed", () => {
  assert.equal(DEFAULT_USER_PREFERENCES.assistantName, "Aether");
  assert.equal(DEFAULT_USER_PREFERENCES.preferredModelProfile, "admin-managed");
  assert.equal(DEFAULT_USER_PREFERENCES.voiceOutput, false);
  assert.equal(DEFAULT_USER_PREFERENCES.responseLanguage, "auto");
});

test("valid personal preferences are accepted", () => {
  assert.deepEqual(validateUserPreferences({
    assistantName: " Aether Prime ",
    responseStyle: "friendly",
    responseDetail: "deep",
    voiceOutput: true,
    voiceStyle: "futuristic",
    responseLanguage: "mr",
    reduceMotion: true,
  }), {
    assistantName: "Aether Prime",
    responseStyle: "friendly",
    responseDetail: "deep",
    voiceOutput: true,
    voiceStyle: "futuristic",
    responseLanguage: "mr",
    reduceMotion: true,
  });
});

test("unknown or administrator-controlled settings cannot be changed", () => {
  assert.throws(() => validateUserPreferences({ isMasterAdmin: true }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ providerApiKey: "secret" }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ permissions: ["users.manage"] }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ preferredModelProfile: "unapproved-profile" }), { statusCode: 400 });
});

test("preference values and payload size are validated", () => {
  assert.throws(() => validateUserPreferences({ voiceOutput: "yes" }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ assistantName: " " }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ assistantName: "A".repeat(41) }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ responseLanguage: "fr" }), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({}), { statusCode: 400 });
  assert.throws(() => validateUserPreferences({ a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1, i: 1, j: 1, k: 1, l: 1, m: 1, n: 1, o: 1, p: 1, q: 1, r: 1, s: 1, t: 1, u: 1 }), { statusCode: 400 });
});
