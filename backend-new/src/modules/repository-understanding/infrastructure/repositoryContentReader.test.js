import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRepositoryContentReader } from "./repositoryContentReader.js";

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "aether-repository-reader-"));
  await fs.mkdir(path.join(root, "src"), { recursive: true });
  await fs.mkdir(path.join(root, "node_modules", "sample"), { recursive: true });
  await fs.mkdir(path.join(root, "secrets"), { recursive: true });
  await fs.writeFile(path.join(root, "src", "index.js"), "export const answer = 42;\n");
  await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ name: "reader-fixture", scripts: { test: "node --test" } }));
  await fs.writeFile(path.join(root, "README.md"), "# Reader fixture\n\nA small project.");
  await fs.writeFile(path.join(root, "records.csv"), "name,score\nAether,100\n");
  await fs.writeFile(path.join(root, "broken.json"), "{ invalid json");
  await fs.writeFile(path.join(root, ".env"), "API_KEY=do-not-read");
  await fs.writeFile(path.join(root, "secrets", "credentials.json"), '{"token":"do-not-read"}');
  await fs.writeFile(path.join(root, "node_modules", "sample", "index.js"), "must not be included");
  await fs.writeFile(path.join(root, "unknown.bin"), Buffer.from([0, 1, 2, 3, 255]));
  return root;
}

test("reads source, structured data, documents and spreadsheets using existing parsers", async () => {
  const root = await fixture();
  try {
    const result = await createRepositoryContentReader().read({ extractionPath: root });
    const byPath = new Map(result.files.map((file) => [file.path, file]));
    assert.match(byPath.get("src/index.js").text, /answer = 42/);
    assert.match(byPath.get("package.json").text, /reader-fixture/);
    assert.match(byPath.get("README.md").text, /Reader fixture/);
    assert.match(byPath.get("records.csv").text, /Aether/);
    assert.equal(byPath.get("src/index.js").parser, "developer-source-parser");
    assert.equal(byPath.get("package.json").parser, "structured-data-parser");
    assert.equal(byPath.get("records.csv").parser, "spreadsheet-parser");
    assert.equal(result.summary.includedFiles, 4);
    assert.ok(result.text.includes("PROJECT FILE TREE"));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("excludes secrets, dependency folders and binary files", async () => {
  const root = await fixture();
  try {
    const result = await createRepositoryContentReader().read({ extractionPath: root });
    const includedPaths = result.files.map((file) => file.path);
    assert.ok(!includedPaths.includes(".env"));
    assert.ok(!includedPaths.includes("secrets/credentials.json"));
    assert.ok(!includedPaths.includes("node_modules/sample/index.js"));
    assert.ok(!includedPaths.includes("unknown.bin"));
    assert.ok(!result.text.includes("do-not-read"));
    assert.ok(result.skipped.some((item) => item.reason === "binary-or-unknown-format"));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("records parser errors per file without failing the complete project read", async () => {
  const root = await fixture();
  try {
    const result = await createRepositoryContentReader().read({ extractionPath: root });
    assert.ok(result.skipped.some((item) => item.path === "broken.json" && item.reason === "parser-error"));
    assert.ok(result.files.some((item) => item.path === "src/index.js"));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("enforces file count, per-file size and total text limits", async () => {
  const root = await fixture();
  try {
    const limited = await createRepositoryContentReader({
      limits: { maxFiles: 1, maxFileBytes: 32, maxTotalReadBytes: 64, maxFileTextCharacters: 8, maxTotalTextCharacters: 8 },
    }).read({ extractionPath: root });
    assert.ok(limited.summary.skippedFiles > 0);
    assert.ok(limited.summary.wasTruncated || limited.summary.includedFiles <= 1);
    assert.ok(limited.text.length <= 8 + 200);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("requires an extracted repository directory path", async () => {
  await assert.rejects(createRepositoryContentReader().read(), /directory path is required/);
});
