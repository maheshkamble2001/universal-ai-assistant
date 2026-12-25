import test from "node:test";
import assert from "node:assert/strict";
import { createGitHubRESTClient } from "../../../../src/modules/task-collections/infrastructure/createGitHubRESTClient.js";

test("requires a token and fetch implementation", () => {
  assert.throws(() => createGitHubRESTClient(), /GitHub token is required/);
  assert.throws(() => createGitHubRESTClient({ token: "secret", fetchImpl: null }), /Fetch-compatible/);
});

test("uses fixed GitHub API origin, bearer auth and read-only GET requests", async () => {
  const calls = [];
  const client = createGitHubRESTClient({
    token: "test-secret",
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return { ok: true, json: async () => ({ full_name: "owner/demo" }) };
    },
  });
  const result = await client.getRepository({ owner: "owner", repo: "demo" });
  assert.equal(result.full_name, "owner/demo");
  assert.equal(calls[0].url, "https://api.github.com/repos/owner/demo");
  assert.equal(calls[0].options.method, "GET");
  assert.equal(calls[0].options.headers.authorization, "Bearer test-secret");
  assert.equal(calls[0].options.redirect, "error");
});

test("decodes repository file content and rejects non-file paths", async () => {
  const client = createGitHubRESTClient({
    token: "test-secret",
    fetchImpl: async () => ({ ok: true, json: async () => ({ type: "file", path: "README.md", sha: "abc", html_url: "https://github.com/owner/demo/blob/main/README.md", encoding: "base64", content: Buffer.from("hello").toString("base64") }) }),
  });
  const file = await client.getFileContents({ owner: "owner", repo: "demo", path: "README.md" });
  assert.equal(file.content, "hello");
  const directoryClient = createGitHubRESTClient({ token: "test-secret", fetchImpl: async () => ({ ok: true, json: async () => [{ type: "file" }] }) });
  await assert.rejects(directoryClient.getFileContents({ owner: "owner", repo: "demo", path: "src" }), { code: "GITHUB_FILE_NOT_FOUND" });
});

test("does not expose response body or token in HTTP errors", async () => {
  const client = createGitHubRESTClient({ token: "top-secret", fetchImpl: async () => ({ ok: false, status: 403, text: async () => "sensitive response" }) });
  await assert.rejects(client.getRepository({ owner: "owner", repo: "private" }), (error) => {
    assert.equal(error.code, "GITHUB_AUTH_OR_PERMISSION_FAILED");
    assert.equal(error.message.includes("top-secret"), false);
    assert.equal(error.message.includes("sensitive response"), false);
    return true;
  });
});

test("lists repository directory contents for the selected branch", async () => {
  const calls = [];
  const client = createGitHubRESTClient({
    token: "test-secret",
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return { ok: true, json: async () => [{ type: "file", path: "src/index.js" }] };
    },
  });

  const entries = await client.listRepositoryContents({
    owner: "owner",
    repo: "demo",
    path: "src",
    ref: "feature/read-code",
  });

  assert.equal(entries[0].path, "src/index.js");
  assert.equal(calls[0].url, "https://api.github.com/repos/owner/demo/contents/src?ref=feature%2Fread-code");
  assert.equal(calls[0].options.method, "GET");
});
