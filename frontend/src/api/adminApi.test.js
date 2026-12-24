import { webcrypto } from "node:crypto";
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { apiRequest, buildQueryString } from "./adminApi.js";

const originalFetch = globalThis.fetch;
const originalSessionStorage = globalThis.sessionStorage;
const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");

function setToken(token = "test-access-token") {
  globalThis.sessionStorage = {
    getItem(key) {
      return key === "accessToken" ? token : null;
    },
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalCryptoDescriptor) Object.defineProperty(globalThis, "crypto", originalCryptoDescriptor);
  else delete globalThis.crypto;
  if (originalSessionStorage === undefined) {
    delete globalThis.sessionStorage;
  } else {
    globalThis.sessionStorage = originalSessionStorage;
  }
});

test("admin API preserves the server authentication response when no access token exists", async () => {
  setToken(null);
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return {
      ok: false,
      status: 401,
      headers: { get: () => "application/json" },
      json: async () => null,
    };
  };
  await assert.rejects(apiRequest("/admin/notifications"), /Request failed \(401\)/);
  assert.equal(fetchCalled, true);
});

test("admin API reports HTTP status when an error response contains malformed JSON", async () => {
  setToken();
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true, writable: true });
  let requestCount = 0;
  let apiRequestCount = 0;
  globalThis.fetch = async (url) => {
    requestCount += 1;
    if (String(url).includes("/crypto/session")) {
      const serverPair = await webcrypto.subtle.generateKey(
        { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"],
      );
      const serverPublicKey = Buffer.from(await webcrypto.subtle.exportKey("spki", serverPair.publicKey)).toString("base64url");
      return {
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => ({
          success: true,
          data: {
            sessionId: "test-session",
            serverPublicKey,
            salt: Buffer.alloc(32, 7).toString("base64url"),
            expiresAt: Date.now() + 60_000,
          },
        }),
      };
    }
    apiRequestCount += 1;
    return {
      ok: false,
      status: 502,
      headers: { get: () => "application/json" },
      json: async () => { throw new SyntaxError("Unexpected end of JSON input"); },
    };
  };
  await assert.rejects(apiRequest("/admin/notifications"), /Request failed \(502\)/);
  assert.equal(apiRequestCount, 1);
  assert.ok(requestCount >= apiRequestCount);
});

test("query string omits empty values and encodes valid filters", () => {
  assert.equal(buildQueryString({ page: 2, pageSize: 5, status: "unread", ignored: "" }),
    "?page=2&pageSize=5&status=unread");
});
