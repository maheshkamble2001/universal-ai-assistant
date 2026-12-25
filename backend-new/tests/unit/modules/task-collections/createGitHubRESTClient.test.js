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


test("lists repository directory entries from a normalized path and selected ref", async () => {
  const calls = [];
  const client = createGitHubRESTClient({
    token: "test-secret",
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return {
        ok: true,
        json: async () => [
          { name: "src", path: "src", type: "dir", sha: "dir-sha" },
          { name: "README.md", path: "README.md", type: "file", sha: "file-sha", size: 20 },
        ],
      };
    },
  });
  const entries = await client.listRepositoryContents({
    owner: "owner",
    repo: "demo",
    path: "src/modules",
    ref: "new-branch-test",
  });
  assert.equal(calls[0].url, "https://api.github.com/repos/owner/demo/contents/src/modules?ref=new-branch-test");
  assert.equal(calls[0].options.method, "GET");
  assert.deepEqual(entries.map((entry) => [entry.name, entry.type]), [["src", "dir"], ["README.md", "file"]]);
  assert.equal("download_url" in entries[0], false);
});

test("lists repository branches across pages using read-only GET requests", async () => {
  const calls = [];
  const client = createGitHubRESTClient({
    token: "test-secret",
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), method: options.method });
      const page = Number(new URL(url).searchParams.get("page"));
      return {
        ok: true,
        json: async () => page === 1
          ? [{ name: "main", commit: { sha: "sha-main" }, protected: true }]
          : [{ name: "feature/nested", commit: { sha: "sha-feature" }, protected: false }],
      };
    },
  });
  const firstPage = await client.listRepositoryBranches({
    owner: "owner", repo: "demo", perPage: 1, page: 1,
  });
  const secondPage = await client.listRepositoryBranches({
    owner: "owner", repo: "demo", perPage: 1, page: 2,
  });
  assert.deepEqual(firstPage.branches, [
    { name: "main", commitSha: "sha-main", protected: true },
  ]);
  assert.equal(firstPage.hasNextPage, true);
  assert.deepEqual(secondPage.branches, [
    { name: "feature/nested", commitSha: "sha-feature", protected: false },
  ]);
  assert.equal(secondPage.hasNextPage, true);
  assert.match(calls[0].url, /\/repos\/owner\/demo\/branches\?per_page=1&page=1$/);
  assert.match(calls[1].url, /\/repos\/owner\/demo\/branches\?per_page=1&page=2$/);
  assert.deepEqual(calls.map((call) => call.method), ["GET", "GET"]);
});

test("rejects traversal paths and non-directory responses", async () => {
  const client = createGitHubRESTClient({
    token: "test-secret",
    fetchImpl: async () => ({ ok: true, json: async () => ({ type: "file" }) }),
  });
  await assert.rejects(
    client.listRepositoryContents({ owner: "owner", repo: "demo", path: "../secrets" }),
    { code: "GITHUB_RESOURCE_INPUT_INVALID", statusCode: 400 },
  );
  await assert.rejects(
    client.listRepositoryContents({ owner: "owner", repo: "demo", path: "README.md" }),
    { code: "GITHUB_DIRECTORY_NOT_FOUND", statusCode: 404 },
  );
});
