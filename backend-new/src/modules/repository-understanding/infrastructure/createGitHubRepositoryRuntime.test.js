import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { createGitHubRepositoryRuntime } from "./createGitHubRepositoryRuntime.js";

function createPrivateKey() {
  return generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  }).privateKey;
}

function response(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

test("composes GitHub App authentication, REST client and repository reader", async () => {
  const privateKey = createPrivateKey();
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push({ path: parsed.pathname, method: options.method || "GET", authorization: options.headers?.authorization });
    if (parsed.pathname === "/repos/acme/widget/installation") return response(200, { id: 77 });
    if (parsed.pathname === "/app/installations/77/access_tokens") {
      return response(201, { token: "installation-token", expires_at: new Date(Date.now() + 60 * 60_000).toISOString() });
    }
    if (parsed.pathname === "/repos/acme/widget") {
      return response(200, { id: 1, name: "widget", full_name: "acme/widget", default_branch: "main" });
    }
    if (parsed.pathname === "/repos/acme/widget/contents") return response(200, []);
    throw new Error("Unexpected GitHub request: " + parsed.pathname);
  };

  const runtime = await createGitHubRepositoryRuntime({
    appId: "12345",
    privateKeyPath: "C:/secure/github-app.pem",
    readFileImpl: async (path, encoding) => {
      assert.equal(path, "C:/secure/github-app.pem");
      assert.equal(encoding, "utf8");
      return privateKey;
    },
    fetchImpl,
  });

  assert.equal(runtime.enabled, true);
  const result = await runtime.readRepository({ owner: "acme", repo: "widget" });
  assert.equal(result.repository.full_name, "acme/widget");
  assert.equal(result.ref, "main");
  assert.equal(result.summary.includedFiles, 0);
  assert.deepEqual(calls.map((call) => call.method), ["GET", "POST", "GET", "GET"]);
  assert.equal(calls.some((call) => call.authorization === "Bearer installation-token"), true);
});

test("lists branches for the selected repository through the GitHub App runtime", async () => {
  const privateKey = createPrivateKey();
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push({ path: parsed.pathname, method: options.method || "GET" });
    if (parsed.pathname === "/repos/acme/widget/installation") return response(200, { id: 77 });
    if (parsed.pathname === "/app/installations/77/access_tokens") {
      return response(201, { token: "installation-token", expires_at: new Date(Date.now() + 60 * 60_000).toISOString() });
    }
    if (parsed.pathname === "/repos/acme/widget/branches") {
      return response(200, [{ name: "main", commit: { sha: "main-sha" }, protected: true }, { name: "feature/reader", commit: { sha: "feature-sha" }, protected: false }]);
    }
    throw new Error("Unexpected GitHub request: " + parsed.pathname);
  };
  const runtime = await createGitHubRepositoryRuntime({
    appId: "12345",
    privateKeyPath: "C:/secure/github-app.pem",
    readFileImpl: async () => privateKey,
    fetchImpl,
  });
  const branches = await runtime.listBranches({ owner: "acme", repo: "widget" });
  assert.deepEqual(branches, {
    branches: [
      { name: "main", commitSha: "main-sha", protected: true },
      { name: "feature/reader", commitSha: "feature-sha", protected: false },
    ],
    page: 1,
    perPage: 100,
    hasNextPage: false,
  });
  assert.deepEqual(calls.map((call) => call.method), ["GET", "POST", "GET"]);
});

test("returns null when GitHub App integration is not configured", async () => {
  assert.equal(await createGitHubRepositoryRuntime(), null);
});

test("requires both App ID and private key path when partially configured", async () => {
  await assert.rejects(
    createGitHubRepositoryRuntime({ appId: "12345" }),
    /Both GitHub App ID and private key path are required/,
  );
  await assert.rejects(
    createGitHubRepositoryRuntime({ privateKeyPath: "C:/secure/github-app.pem" }),
    /Both GitHub App ID and private key path are required/,
  );
});

test("does not initialize when the private key cannot be read", async () => {
  await assert.rejects(
    createGitHubRepositoryRuntime({
      appId: "12345",
      privateKeyPath: "C:/missing/github-app.pem",
      readFileImpl: async () => { throw Object.assign(new Error("missing"), { code: "ENOENT" }); },
    }),
    (error) => error.code === "ENOENT",
  );
});

test("lists repositories available to GitHub App installations", async () => {
  const privateKey = createPrivateKey();
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push({ path: parsed.pathname, method: options.method || "GET" });
    if (parsed.pathname === "/app/installations") return response(200, [{ id: 77 }]);
    if (parsed.pathname === "/app/installations/77/access_tokens") {
      return response(201, { token: "installation-token", expires_at: new Date(Date.now() + 60 * 60_000).toISOString() });
    }
    if (parsed.pathname === "/installation/repositories") {
      return response(200, { repositories: [{ id: 2, name: "widget", full_name: "acme/widget", owner: { login: "acme" }, default_branch: "main" }] });
    }
    throw new Error("Unexpected GitHub request: " + parsed.pathname);
  };
  const runtime = await createGitHubRepositoryRuntime({
    appId: "12345", privateKeyPath: "C:/secure/github-app.pem",
    readFileImpl: async () => privateKey, fetchImpl,
  });
  const result = await runtime.listRepositories({ page: 1, perPage: 100 });
  assert.equal(result.repositories[0].fullName, "acme/widget");
  assert.equal(result.repositories[0].defaultBranch, "main");
  assert.equal(result.hasNextPage, false);
  assert.deepEqual(calls.map((call) => call.method), ["GET", "POST", "GET"]);
});
