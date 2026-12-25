import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createArchiveManifestUtility } from "./archiveManifestUtility.js";

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "aether-archive-manifest-"));
  await fs.mkdir(path.join(root, "src", "nested"), { recursive: true });
  await fs.mkdir(path.join(root, "docs"));
  await fs.writeFile(path.join(root, "README.md"), "# project");
  await fs.writeFile(path.join(root, "package.json"), '{"name":"sample"}');
  await fs.writeFile(path.join(root, "src", "index.js"), "console.log('ok')");
  await fs.writeFile(path.join(root, "src", "nested", "types.d.ts"), "export {}");
  await fs.writeFile(path.join(root, "docs", "guide.pdf"), "%PDF");
  return root;
}

test("builds a deterministic manifest with file metadata and summaries", async () => {
  const root = await createFixture();
  try {
    const result = await createArchiveManifestUtility().build({ extractionPath: root });
    assert.deepEqual(result.entries.map((entry) => entry.path), [
      "README.md", "docs", "docs/guide.pdf", "package.json", "src", "src/index.js", "src/nested", "src/nested/types.d.ts"
    ]);
    assert.equal(result.summary.fileCount, 5);
    assert.equal(result.summary.directoryCount, 3);
    assert.equal(result.summary.totalFileBytes, 9 + 17 + 17 + 4 + 9);
    assert.equal(result.files.find((file) => file.path === "src/index.js").category, "source-code");
    assert.equal(result.files.find((file) => file.path === "README.md").mimeType, "text/markdown");
    assert.equal(result.summary.extensionCounts[".js"], 1);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("rejects symbolic links and non-directory roots", async () => {
  const root = await createFixture();
  const outside = path.join(root, "..", "outside-manifest-target");
  await fs.writeFile(outside, "outside");
  try {
    let symlinkCreated = false;
    try {
      await fs.symlink(outside, path.join(root, "linked-file"));
      symlinkCreated = true;
    } catch (error) {
      if (!["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) throw error;
    }
    if (symlinkCreated) {
      await assert.rejects(
        createArchiveManifestUtility().build({ extractionPath: root }),
        (error) => error.code === "ARCHIVE_MANIFEST_SYMLINK_BLOCKED"
      );
    }
    await assert.rejects(
      createArchiveManifestUtility().build({ extractionPath: path.join(root, "README.md") }),
      /real directory/
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(outside, { force: true });
  }
});

test("enforces entry, depth and total byte limits", async () => {
  const root = await createFixture();
  try {
    await assert.rejects(
      createArchiveManifestUtility({ limits: { maxEntries: 2 } }).build({ extractionPath: root }),
      (error) => error.code === "ARCHIVE_MANIFEST_ENTRY_LIMIT"
    );
    await assert.rejects(
      createArchiveManifestUtility({ limits: { maxDepth: 1 } }).build({ extractionPath: root }),
      (error) => error.code === "ARCHIVE_MANIFEST_DEPTH_LIMIT"
    );
    await assert.rejects(
      createArchiveManifestUtility({ limits: { maxTotalBytes: 5 } }).build({ extractionPath: root }),
      (error) => error.code === "ARCHIVE_MANIFEST_SIZE_LIMIT"
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test("requires an extraction directory path", async () => {
  await assert.rejects(createArchiveManifestUtility().build(), /directory path is required/);
});
