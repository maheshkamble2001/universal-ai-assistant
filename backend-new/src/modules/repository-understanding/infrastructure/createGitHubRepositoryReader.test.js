import test from "node:test";
import assert from "node:assert/strict";
import { createGitHubRepositoryReader } from "./createGitHubRepositoryReader.js";

function createClient({ directories = {}, files = {}, repository = {} } = {}) {
  const calls = [];
  return {
    calls,
    client: {
      async getRepository(args) {
        calls.push({ method: "getRepository", args });
        return { full_name: "owner/demo", default_branch: "main", ...repository };
      },
      async listRepositoryContents(args) {
        calls.push({ method: "listRepositoryContents", args });
        return directories[args.path || ""] || [];
      },
      async getFileContents(args) {
        calls.push({ method: "getFileContents", args });
        const file = files[args.path];
        if (!file) throw Object.assign(new Error("Not found"), { code: "GITHUB_FILE_NOT_FOUND" });
        return { path: args.path, sha: "file-sha", html_url: "https://github.com/owner/demo/blob/main/file.js", size: Buffer.byteLength(file), content: file };
      },
    },
  };
}

test("lists repository root and nested directories using the default branch", async () => {
  const { client, calls } = createClient({
    directories: {
      "": [
        { type: "dir", name: "src", path: "src", sha: "dir-sha" },
        { type: "file", name: "README.md", path: "README.md", size: 20, sha: "readme-sha" },
      ],
      src: [
        { type: "dir", name: "modules", path: "src/modules", sha: "modules-sha" },
        { type: "file", name: "index.js", path: "src/index.js", size: 10, sha: "index-sha" },
      ],
      "src/modules": [
        { type: "file", name: "feature.js", path: "src/modules/feature.js", size: 15, sha: "feature-sha" },
      ],
    },
  });

  const result = await createGitHubRepositoryReader({ githubClient: client }).listTree({
    owner: "owner",
    repo: "demo",
  });

  assert.equal(result.repository, "owner/demo");
  assert.equal(result.branch, "main");
  assert.deepEqual(result.summary, { directories: 2, files: 3, entries: 5, truncated: false });
  assert.ok(result.entries.some((entry) => entry.path === "src/modules/feature.js"));
  assert.ok(calls.some((call) => call.method === "listRepositoryContents" && call.args.ref === "main"));
});

test("uses an explicitly selected branch", async () => {
  const { client, calls } = createClient();
  await createGitHubRepositoryReader({ githubClient: client }).listTree({
    owner: "owner",
    repo: "demo",
    branch: "feature/my-work",
  });
  assert.ok(calls.some((call) => call.method === "listRepositoryContents" && call.args.ref === "feature/my-work"));
});

test("excludes secrets and generated dependency folders from repository listings", async () => {
  const { client } = createClient({
    directories: {
      "": [
        { type: "file", name: ".env", path: ".env", size: 20 },
        { type: "file", name: ".env.example", path: ".env.example", size: 20 },
        { type: "dir", name: "node_modules", path: "node_modules" },
        { type: "dir", name: "secrets", path: "secrets" },
        { type: "file", name: "app.js", path: "app.js", size: 10 },
      ],
      node_modules: [{ type: "file", name: "ignored.js", path: "node_modules/ignored.js" }],
      secrets: [{ type: "file", name: "credentials.json", path: "secrets/credentials.json" }],
    },
  });

  const result = await createGitHubRepositoryReader({ githubClient: client }).listTree({
    owner: "owner",
    repo: "demo",
  });
  const paths = result.entries.map((entry) => entry.path);
  assert.ok(paths.includes(".env.example"));
  assert.ok(paths.includes("app.js"));
  assert.ok(!paths.includes(".env"));
  assert.ok(!paths.includes("node_modules"));
  assert.ok(!paths.includes("secrets"));
});

test("enforces maximum entries and directory depth", async () => {
  const { client } = createClient({
    directories: {
      "": [
        { type: "dir", name: "one", path: "one" },
        { type: "file", name: "root.js", path: "root.js" },
      ],
      one: [
        { type: "dir", name: "two", path: "one/two" },
      ],
      "one/two": [
        { type: "file", name: "deep.js", path: "one/two/deep.js" },
      ],
    },
  });

  const limited = createGitHubRepositoryReader({
    githubClient: client,
    limits: { maxDepth: 1, maxEntries: 10 },
  });
  const result = await limited.listTree({ owner: "owner", repo: "demo" });
  assert.equal(result.summary.truncated, true);
  assert.ok(!result.entries.some((entry) => entry.path === "one/two/deep.js"));

  const capped = createGitHubRepositoryReader({
    githubClient: client,
    limits: { maxDepth: 5, maxEntries: 1 },
  });
  const cappedResult = await capped.listTree({ owner: "owner", repo: "demo" });
  assert.equal(cappedResult.entries.length, 1);
  assert.equal(cappedResult.summary.truncated, true);
});

test("reads a source file from the selected branch", async () => {
  const { client, calls } = createClient({
    files: { "src/index.js": "export const answer = 42;\n" },
  });

  const result = await createGitHubRepositoryReader({ githubClient: client }).readFile({
    owner: "owner",
    repo: "demo",
    path: "src/index.js",
    branch: "feature/read-code",
  });

  assert.match(result.text, /answer = 42/);
  assert.equal(result.branch, "feature/read-code");
  assert.ok(calls.some((call) => call.method === "getFileContents" && call.args.ref === "feature/read-code"));
});

test("blocks sensitive paths and path traversal before requesting file content", async () => {
  const { client, calls } = createClient();
  const reader = createGitHubRepositoryReader({ githubClient: client });

  await assert.rejects(
    reader.readFile({ owner: "owner", repo: "demo", path: "../.env" }),
    { code: "GITHUB_REPOSITORY_PATH_INVALID" },
  );
  await assert.rejects(
    reader.readFile({ owner: "owner", repo: "demo", path: "config/private-key.pem" }),
    { code: "GITHUB_REPOSITORY_PATH_BLOCKED" },
  );
  assert.equal(calls.some((call) => call.method === "getFileContents"), false);
});

test("rejects oversized and binary files", async () => {
  const oversizedClient = createClient({ files: { "large.js": "x".repeat(30) } }).client;
  const limitedReader = createGitHubRepositoryReader({
    githubClient: oversizedClient,
    limits: { maxFileBytes: 10 },
  });
  await assert.rejects(
    limitedReader.readFile({ owner: "owner", repo: "demo", path: "large.js" }),
    { code: "GITHUB_FILE_SIZE_LIMIT" },
  );

  const binaryClient = createClient({ files: { "image.png": "binary\u0000data" } }).client;
  await assert.rejects(
    createGitHubRepositoryReader({ githubClient: binaryClient }).readFile({
      owner: "owner",
      repo: "demo",
      path: "image.png",
    }),
    { code: "GITHUB_BINARY_FILE_UNSUPPORTED" },
  );
});

test("requires a compatible GitHub REST client", () => {
  assert.throws(() => createGitHubRepositoryReader(), /compatible GitHub REST client is required/);
});
