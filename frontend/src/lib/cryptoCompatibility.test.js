import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes,webcrypto} from "node:crypto";
import {encryptJsonPayload,decryptJsonPayload} from "./cryptoPrimitives.js";
import {encryptJson,decryptJson} from "../../../backend-new/src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";

Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });

test("frontend encrypted payload is decryptable by backend", async () => {
  const rawKey = randomBytes(32);
  const frontendKey = await crypto.subtle.importKey(
    "raw", rawKey, {name:"AES-GCM"}, false, ["encrypt","decrypt"],
  );
  const value = {source:"frontend",message:"cross-runtime compatibility",nested:{ok:true}};
  const encrypted = await encryptJsonPayload(value, frontendKey);
  assert.deepEqual(decryptJson(encrypted, rawKey), value);
});

test("backend encrypted payload is decryptable by frontend", async () => {
  const rawKey = randomBytes(32);
  const frontendKey = await crypto.subtle.importKey(
    "raw", rawKey, {name:"AES-GCM"}, false, ["encrypt","decrypt"],
  );
  const value = {source:"backend",message:"cross-runtime compatibility",nested:{ok:true}};
  const encrypted = encryptJson(value, rawKey);
  assert.deepEqual(await decryptJsonPayload(encrypted, frontendKey), value);
});
