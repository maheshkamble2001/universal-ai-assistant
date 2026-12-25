import test from "node:test";
import assert from "node:assert/strict";
import { createGitHubRepositoryReader } from "./createGitHubRepositoryReader.js";

function createClient(overrides = {}) {
  const calls = [];
  const client = {
    getRepository: async () => ({
      id: 1,
      name: "demo",
      full_name: "owner/demo",
      html_url: "https://github.com/owner/demo",
      default_branch: "main",
      private: true,
      permissions: { admin: true },
    }),
    listRepositoryContents: async ({ path = "" }) => {
      calls.push({ action: "list", path });
      if (!path) {
        return [
          { name: "src", path: "src", type: "dir" },
          { name: "README.md", path: "README.md", type: "file", size: 12, sha: "readme-sha" },
          { name: ".env", path: ".env", type: "file", size: 20 },
          { name: ".env.example", path: ".env.example", type: "file", size: 10 },
          { name: "node_modules", path: "node_modules", type: "dir" },
          { name: "logo.png", path: "logo.png", type: "file", size: 10 },
        ];
      }
      if (path === "src") {
        return [
          { name: "index.js", path: "src/index.js", type: "file", size: 15, sha: "index-sha" },
          { name: "credentials.json", path: "src/credentials.json", type: "file", size: 20 },
        ];
      }
      return [];
    },
    getFileContents: async ({ path }) => {
      calls.push({ action: "file", path });
      return {
        path,
        sha: path === "README.md" ? "readme-sha" : "index-sha",
        content: path === "README.md" ? "# Demo project" : "export const answer = 42;",
      };
    },
    ...overrides,
  };
  return { client, calls };
}

test("requires an authenticated GitHub client with repository read methods", () => {
  assert.throws(() => createGitHubRepositoryReader(), /authenticated GitHub REST client/);
  assert.throws(() => createGitHubRepositoryReader({ client: {} }), /getRepository/);
});

test("reads a repository tree and text files while excluding secrets and generated folders", async () => {
  const { client, calls } = createClient();
  const reader = createGitHubRepositoryReader({ client });
  const result = await reader.read({ owner: "owner", repo: "demo" });

  assert.equal(result.repository.full_name, "owner/demo");
  assert.equal(result.ref, "main");
  assert.deepEqual(result.fileTree, [".env.example", "README.md", "src/index.js"]);
  assert.equal(result.files.length, 3);
  assert.match(result.text, /FILE: src\/index.js/);
  assert.equal(result.summary.includedFiles, 3);
  assert.ok(result.skipped.some((item) => item.path === ".env" && item.reason === "excluded-path"));
  assert.ok(result.skipped.some((item) => item.path === "node_modules" && item.reason === "excluded-path"));
  assert.equal(calls.some((call) => call.action === "file" && call.path === ".env"), false);
  assert.equal(calls.some((call) => call.action === "file" && call.path === "src/credentials.json"), false);
  assert.equal("permissions" in result.repository, false);
});

test("uses a requested ref and subdirectory without reading outside that path", async () => {
  const { client, calls } = createClient();
  const reader = createGitHubRepositoryReader({ client });
  const result = await reader.read({ owner: "owner", repo: "demo", ref: "feature/work", path: "src" });

  assert.equal(result.ref, "feature/work");
  assert.deepEqual(calls.filter((call) => call.action === "list").map((call) => call.path), ["src"]);
  assert.deepEqual(result.fileTree, ["src/index.js"]);
});

test("rejects repository path traversal and invalid limits", async () => {
  const { client } = createClient();
  const reader = createGitHubRepositoryReader({ client });
  await assert.rejects(reader.read({ owner: "owner", repo: "demo", path: "../secrets" }), {
    code: "GITHUB_REPOSITORY_INPUT_INVALID",
  });
  assert.throws(() => createGitHubRepositoryReader({ client, limits: { maxFiles: 0 } }), /positive safe integer/);
});

test("enforces file-size and total-text limits", async () => {
  const { client } = createClient({
    listRepositoryContents: async () => [
      { name: "README.md", path: "README.md", type: "file", size: 500 },
      { name: "notes.txt", path: "notes.txt", type: "file", size: 5 },
    ],
    getFileContents: async ({ path }) => ({
      path,
      content: path === "README.md" ? "x".repeat(500) : "y".repeat(20),
    }),
  });
  const reader = createGitHubRepositoryReader({
    client,
    limits: { maxFileBytes: 100, maxTotalTextCharacters: 10 },
  });
  const result = await reader.read({ owner: "owner", repo: "demo" });

  assert.deepEqual(result.fileTree, ["notes.txt"]);
  assert.ok(result.skipped.some((item) => item.path === "README.md" && item.reason === "file-size-limit"));
  assert.equal(result.files[0].text.length, 10);
  assert.equal(result.files[0].wasTruncated, true);
  assert.equal(result.summary.wasTruncated, true);
});

test("skips binary or invalid text content", async () => {
  const { client } = createClient({
    listRepositoryContents: async () => [
      { name: "README.md", path: "README.md", type: "file", size: 5 },
    ],
    getFileContents: async () => ({ content: "bad\u0000text" }),
  });
  const result = await createGitHubRepositoryReader({ client }).read({ owner: "owner", repo: "demo" });
  assert.equal(result.files.length, 0);
  assert.equal(result.skipped[0].reason, "binary-or-invalid-text-content");
});
