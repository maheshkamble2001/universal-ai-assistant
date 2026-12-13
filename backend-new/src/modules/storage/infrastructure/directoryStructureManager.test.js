import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  createStorageDirectoryStructure,
  STORAGE_DIRECTORY_LAYOUT,
} from "./directoryStructureManager.js";

test("creates the standard storage directory tree automatically", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "universal-ai-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));

  const selectedRoot = path.join(tempRoot, "user-selected-location");
  const result = await createStorageDirectoryStructure({ rootPath: selectedRoot });

  assert.equal(result.directories.length, STORAGE_DIRECTORY_LAYOUT.length);
  assert.equal(result.ensuredCount, STORAGE_DIRECTORY_LAYOUT.length);
  assert.equal(result.rootPath, await fs.realpath(selectedRoot));

  for (const relativePath of STORAGE_DIRECTORY_LAYOUT) {
    const stat = await fs.stat(path.join(selectedRoot, ...relativePath.split("/")));
    assert.equal(stat.isDirectory(), true, `${relativePath} should be a directory`);
  }
});

test("is idempotent and preserves files in existing directories", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "universal-ai-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));

  const markerPath = path.join(tempRoot, "images", "original", "keep.txt");
  await fs.mkdir(path.dirname(markerPath), { recursive: true });
  await fs.writeFile(markerPath, "preserve");

  await createStorageDirectoryStructure({ rootPath: tempRoot });
  await createStorageDirectoryStructure({ rootPath: tempRoot });

  assert.equal(await fs.readFile(markerPath, "utf8"), "preserve");
});

test("rejects missing roots and unsafe relative directory entries", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "universal-ai-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));

  await assert.rejects(
    createStorageDirectoryStructure({ rootPath: " " }),
    /root path is required/i,
  );
  await assert.rejects(
    createStorageDirectoryStructure({ rootPath: path.parse(tempRoot).root }),
    /filesystem root cannot be used/i,
  );
  await assert.rejects(
    createStorageDirectoryStructure({ rootPath: tempRoot, directoryLayout: ["../outside"] }),
    /unsafe storage directory entry/i,
  );
  await assert.rejects(
    createStorageDirectoryStructure({ rootPath: tempRoot, directoryLayout: ["C:/outside"] }),
    /unsafe storage directory entry/i,
  );
});

test("rejects a directory symlink that resolves outside the selected root", async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "universal-ai-storage-"));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));

  const selectedRoot = path.join(tempRoot, "selected");
  const outsideRoot = path.join(tempRoot, "outside");
  await fs.mkdir(selectedRoot, { recursive: true });
  await fs.mkdir(outsideRoot, { recursive: true });

  try {
    await fs.symlink(outsideRoot, path.join(selectedRoot, "images"), "dir");
  } catch (error) {
    if (["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) {
      t.skip("Directory symlinks are not permitted in this environment.");
      return;
    }
    throw error;
  }

  await assert.rejects(
    createStorageDirectoryStructure({
      rootPath: selectedRoot,
      directoryLayout: ["images/original"],
    }),
    /outside the configured root/i,
  );
});
