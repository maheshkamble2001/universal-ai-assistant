import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_PROVIDER_KEYS, testStorageProviderConnection } from "./storageProviderConnections.js";

test("exposes only the selected three storage providers", () => {
  assert.deepEqual(STORAGE_PROVIDER_KEYS.sort(), ["cloudflare-r2", "dropbox", "onedrive"]);
});

test("OneDrive refreshes OAuth token and reads quota without exposing token", async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("/oauth2/v2.0/token")) {
      return new Response(JSON.stringify({ access_token: "temporary-token" }), { status: 200 });
    }
    return new Response(JSON.stringify({
      name: "Personal OneDrive",
      driveType: "personal",
      quota: { total: 5000000000, used: 1200 },
    }), { status: 200 });
  };
  const result = await testStorageProviderConnection("onedrive", {
    env: {
      ONEDRIVE_CLIENT_ID: "client",
      ONEDRIVE_CLIENT_SECRET: "secret",
      ONEDRIVE_REFRESH_TOKEN: "refresh",
    },
    fetchImpl,
  });
  assert.equal(result.quotaBytes, 5000000000);
  assert.equal(result.usedBytes, 1200);
  assert.equal(calls.length, 2);
  assert.equal(JSON.stringify(result).includes("temporary-token"), false);
});

test("Dropbox reads account allocation and used space", async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes("/oauth2/token")) {
      return new Response(JSON.stringify({ access_token: "temporary-token" }), { status: 200 });
    }
    return new Response(JSON.stringify({
      used: 250,
      allocation: { ".tag": "individual", allocated: 2000000000 },
    }), { status: 200 });
  };
  const result = await testStorageProviderConnection("dropbox", {
    env: {
      DROPBOX_APP_KEY: "app",
      DROPBOX_APP_SECRET: "secret",
      DROPBOX_REFRESH_TOKEN: "refresh",
    },
    fetchImpl,
  });
  assert.equal(result.quotaBytes, 2000000000);
  assert.equal(result.usedBytes, 250);
});

test("Cloudflare R2 verifies configured bucket but leaves quota unknown", async () => {
  let request;
  const fetchImpl = async (url, options) => {
    request = { url: String(url), options };
    return new Response(null, { status: 200 });
  };
  const result = await testStorageProviderConnection("cloudflare-r2", {
    env: {
      CLOUDFLARE_R2_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
      CLOUDFLARE_R2_ACCESS_KEY_ID: "access",
      CLOUDFLARE_R2_SECRET_ACCESS_KEY: "secret",
      CLOUDFLARE_R2_BUCKET: "assistant-storage",
    },
    fetchImpl,
  });
  assert.equal(request.options.method, "HEAD");
  assert.match(request.options.headers.authorization, /^AWS4-HMAC-SHA256 /);
  assert.equal(result.connected, true);
  assert.equal(result.quotaBytes, null);
  assert.equal(result.usedBytes, null);
});

test("missing credentials fail before making provider requests", async () => {
  let called = false;
  await assert.rejects(
    testStorageProviderConnection("onedrive", {
      env: {},
      fetchImpl: async () => { called = true; },
    }),
    { code: "STORAGE_CONFIGURATION_MISSING" },
  );
  assert.equal(called, false);
});

test("rejects unknown providers", async () => {
  await assert.rejects(testStorageProviderConnection("google-drive"), {
    code: "STORAGE_PROVIDER_UNSUPPORTED",
  });
});
