import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { apiRequest, buildQueryString } from "./adminApi.js";

const originalFetch = globalThis.fetch;
const originalSessionStorage = globalThis.sessionStorage;

function setToken(token = "test-access-token") {
  globalThis.sessionStorage = {
    getItem(key) {
      return key === "accessToken" ? token : null;
    },
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalSessionStorage === undefined) {
    delete globalThis.sessionStorage;
  } else {
    globalThis.sessionStorage = originalSessionStorage;
  }
});

test("admin API rejects requests when no access token exists", async () => {
  setToken(null);
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("fetch should not be called");
  };
  await assert.rejects(apiRequest("/admin/notifications"), /Please log in to continue/);
  assert.equal(fetchCalled, false);
});

test("admin API reports HTTP status when an error response contains malformed JSON", async () => {
  setToken();
  globalThis.fetch = async () => ({
    ok: false,
    status: 502,
    headers: { get: () => "application/json" },
    json: async () => { throw new SyntaxError("Unexpected end of JSON input"); },
  });
  await assert.rejects(apiRequest("/admin/notifications"), /Request failed \(502\)/);
});

test("admin API preserves server error messages from valid JSON", async () => {
  setToken();
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    headers: { get: () => "application/json" },
    json: async () => ({ success: false, message: "Invalid notification preference." }),
  });
  await assert.rejects(apiRequest("/admin/notifications/preferences/UNKNOWN", {
    method: "PATCH",
    body: { enabled: true },
  }), /Invalid notification preference/);
});

test("query string omits empty values and encodes valid filters", () => {
  assert.equal(buildQueryString({ page: 2, pageSize: 5, status: "unread", ignored: "" }),
    "?page=2&pageSize=5&status=unread");
});
