import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify as verifySignature } from "node:crypto";
import { createGitHubAppInstallationTokenService } from "./createGitHubAppInstallationTokenService.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

function decodeJwt(token) {
  const [header, payload, signature] = token.split(".");
  return {
    header: JSON.parse(Buffer.from(header, "base64url").toString("utf8")),
    payload: JSON.parse(Buffer.from(payload, "base64url").toString("utf8")),
    unsigned: header + "." + payload,
    signature: Buffer.from(signature, "base64url"),
  };
}

test("creates a short-lived app JWT and exchanges it for a cached installation token", async () => {
  const calls = [];
  const now = () => Date.parse("2026-12-25T12:00:00.000Z");
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    if (calls.length === 1) {
      return { ok: true, json: async () => ({ id: 12345 }) };
    }
    return {
      ok: true,
      json: async () => ({
        token: "installation-token-secret",
        expires_at: "2026-12-25T13:00:00.000Z",
      }),
    };
  };
  const service = createGitHubAppInstallationTokenService({
    appId: "98765",
    privateKey,
    fetchImpl,
    now,
  });

  const token = await service.getToken({ owner: "octocat", repo: "hello-world" });
  const cached = await service.getToken({ owner: "Octocat", repo: "Hello-World" });

  assert.equal(token, "installation-token-secret");
  assert.equal(cached, token);
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/repos\/octocat\/hello-world\/installation$/);
  assert.equal(calls[0].options.method, "GET");
  assert.match(calls[1].url, /\/app\/installations\/12345\/access_tokens$/);
  assert.equal(calls[1].options.method, "POST");

  const jwt = calls[0].options.headers.authorization.replace(/^Bearer /, "");
  const decoded = decodeJwt(jwt);
  assert.deepEqual(decoded.header, { alg: "RS256", typ: "JWT" });
  assert.equal(decoded.payload.iss, "98765");
  assert.equal(decoded.payload.exp - decoded.payload.iat, 540);
  assert.equal(verifySignature("RSA-SHA256", Buffer.from(decoded.unsigned), publicKey, decoded.signature), true);
  assert.equal(calls[0].options.headers.authorization.includes(token), false);
});

test("rejects missing app credentials and invalid repository selectors", async () => {
  assert.throws(() => createGitHubAppInstallationTokenService({ appId: "", privateKey }), /App ID/);
  assert.throws(() => createGitHubAppInstallationTokenService({ appId: "1", privateKey: "not-a-key" }), /private key/);
  const service = createGitHubAppInstallationTokenService({ appId: "1", privateKey, fetchImpl: async () => { throw new Error("must not fetch"); } });
  await assert.rejects(service.getToken({ owner: "../octocat", repo: "repo" }), { code: "GITHUB_REPOSITORY_INPUT_INVALID" });
});

test("maps missing installations to a safe not-found error without leaking response bodies", async () => {
  const service = createGitHubAppInstallationTokenService({
    appId: "1",
    privateKey,
    fetchImpl: async () => ({
      ok: false,
      status: 404,
      json: async () => ({ message: "private response details" }),
    }),
  });
  await assert.rejects(
    service.getToken({ owner: "octocat", repo: "private-repo" }),
    (error) => error.code === "GITHUB_APP_INSTALLATION_NOT_FOUND"
      && error.statusCode === 404
      && !error.message.includes("private response details"),
  );
});
