import test from "node:test";
import assert from "node:assert/strict";
import { createGitHubTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createGitHubTaskResourceAdapter.js";

function client(overrides = {}) {
  return {
    getRepository: async () => ({ id: 1, name: "demo", full_name: "owner/demo", html_url: "https://github.com/owner/demo", private: false, permissions: { admin: true }, owner: { login: "owner" } }),
    listIssues: async () => [{ id: 2, number: 7, title: "Bug", state: "open", html_url: "https://github.com/owner/demo/issues/7", user: { login: "contributor", email: "private@example.com" }, labels: [{ name: "bug" }] }],
    getIssue: async () => ({ id: 2, number: 7, title: "Bug", state: "open" }),
    listPullRequests: async () => [{ id: 3, number: 8, title: "PR", draft: true, head: { ref: "feature" }, base: { ref: "main" } }],
    getPullRequest: async () => ({ id: 3, number: 8, title: "PR", merged: false }),
    getFileContents: async () => ({ path: "README.md", sha: "abc", content: "hello", encoding: "utf-8" }),
    ...overrides,
  };
}

test("requires an explicitly injected authenticated GitHub client contract", () => {
  assert.throws(() => createGitHubTaskResourceAdapter(), /authenticated GitHub client/);
  assert.throws(() => createGitHubTaskResourceAdapter({ client: {} }), /getRepository/);
});

test("exposes read-only capabilities and projects repository data without sensitive fields", async () => {
  const adapter = createGitHubTaskResourceAdapter({ client: client() });
  assert.equal(adapter.resourceKey, "github");
  assert.ok(adapter.capabilities.includes("GET_REPOSITORY"));
  const result = await adapter.execute({ operation: "GET_REPOSITORY", input: { owner: "owner", repo: "demo" } });
  assert.equal(result.repository.full_name, "owner/demo");
  assert.equal("permissions" in result.repository, false);
  assert.equal("owner" in result.repository, false);
});

test("lists issues and strips private user fields", async () => {
  const adapter = createGitHubTaskResourceAdapter({ client: client() });
  const result = await adapter.execute({ operation: "LIST_ISSUES", input: { owner: "owner", repo: "demo", perPage: 20 } });
  assert.equal(result.items[0].number, 7);
  assert.deepEqual(result.items[0].labels, ["bug"]);
  assert.deepEqual(result.items[0].user, { login: "contributor" });
});

test("supports read-only pull request and file operations", async () => {
  const adapter = createGitHubTaskResourceAdapter({ client: client() });
  const pulls = await adapter.execute({ operation: "LIST_PULL_REQUESTS", input: { owner: "owner", repo: "demo" } });
  assert.equal(pulls.items[0].head.ref, "feature");
  const file = await adapter.execute({ operation: "GET_FILE_CONTENTS", input: { owner: "owner", repo: "demo", path: "README.md" } });
  assert.equal(file.file.content, "hello");
});

test("rejects writes, arbitrary URLs, invalid pagination and path traversal", async () => {
  const adapter = createGitHubTaskResourceAdapter({ client: client() });
  await assert.rejects(adapter.execute({ operation: "CREATE_ISSUE", input: { owner: "owner", repo: "demo" } }), { code: "GITHUB_OPERATION_NOT_ALLOWED", statusCode: 403 });
  let received;\n  const safeAdapter = createGitHubTaskResourceAdapter({ client: client({ getRepository: async (args) => { received = args; return { full_name: "owner/demo" }; } }) });\n  await safeAdapter.execute({ operation: "GET_REPOSITORY", input: { owner: "owner", repo: "demo", url: "https://attacker.test" } });\n  assert.deepEqual(received, { owner: "owner", repo: "demo" });
  await assert.rejects(adapter.execute({ operation: "LIST_ISSUES", input: { owner: "owner", repo: "demo", perPage: 101 } }), { code: "GITHUB_RESOURCE_INPUT_INVALID" });
  await assert.rejects(adapter.execute({ operation: "GET_FILE_CONTENTS", input: { owner: "owner", repo: "demo", path: "../secrets.env" } }), { code: "GITHUB_RESOURCE_INPUT_INVALID" });
});

test("does not expose file content larger than the configured limit", async () => {
  const adapter = createGitHubTaskResourceAdapter({ client: client({ getFileContents: async () => ({ content: "x".repeat(100_001) }) }) });
  await assert.rejects(adapter.execute({ operation: "GET_FILE_CONTENTS", input: { owner: "owner", repo: "demo", path: "large.txt" } }), { code: "GITHUB_FILE_TOO_LARGE", statusCode: 413 });
});
