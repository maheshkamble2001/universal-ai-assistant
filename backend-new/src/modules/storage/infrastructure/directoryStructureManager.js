import fs from "node:fs/promises";
import path from "node:path";

export const STORAGE_DIRECTORY_LAYOUT = Object.freeze([
  "images/original",
  "images/thumbnails",
  "videos/original",
  "videos/thumbnails",
  "audio/original",
  "audio/processed",
  "voice/original",
  "voice/processed",
  "documents/pdf",
  "documents/word",
  "documents/spreadsheets",
  "documents/presentations",
  "documents/text",
  "developer-files",
  "archives",
  "temporary",
  "previews",
  "metadata",
]);

function assertRootPath(rootPath) {
  if (typeof rootPath !== "string" || rootPath.trim() === "") {
    throw new TypeError("A storage root path is required.");
  }

  if (rootPath.includes("\0")) {
    throw new TypeError("Storage root path contains an invalid null character.");
  }

  const resolvedPath = path.resolve(rootPath.trim());
  if (path.parse(resolvedPath).root === resolvedPath) {
    throw new TypeError("A filesystem root cannot be used as the storage directory. Select a dedicated folder.");
  }
  return resolvedPath;
}

function isPathInside(parentPath, childPath) {
  const relative = path.relative(parentPath, childPath);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

/**
 * Creates the standard directory tree inside an explicitly configured server-side
 * storage root. Existing directories are preserved. This function never deletes
 * files and refuses to follow a pre-existing symlink outside the selected root.
 *
 * Browser-local folders must be provisioned through the browser File System
 * Access API after the user grants directory permission; a server process cannot
 * create folders on a user's computer by receiving a client path.
 */
export async function createStorageDirectoryStructure({
  rootPath,
  fileSystem = fs,
  directoryLayout = STORAGE_DIRECTORY_LAYOUT,
} = {}) {
  const resolvedRoot = assertRootPath(rootPath);

  if (!Array.isArray(directoryLayout) || directoryLayout.length === 0) {
    throw new TypeError("Storage directory layout must be a non-empty array.");
  }

  const safeDirectories = directoryLayout.map((entry) => {
    if (typeof entry !== "string" || entry.trim() === "") {
      throw new TypeError("Every storage directory entry must be a non-empty relative path.");
    }

    const normalized = entry.replace(/\\/g, "/");
    if (
      normalized.startsWith("/") ||
      /^[a-zA-Z]:/.test(normalized) ||
      normalized.split("/").some((part) => part === "" || part === "." || part === "..") ||
      normalized.includes("\0")
    ) {
      throw new TypeError(`Unsafe storage directory entry: ${entry}`);
    }

    return normalized;
  });

  await fileSystem.mkdir(resolvedRoot, { recursive: true });
  const realRoot = await fileSystem.realpath(resolvedRoot);
  const created = [];

  for (const relativeDirectory of safeDirectories) {
    const targetPath = path.resolve(realRoot, ...relativeDirectory.split("/"));
    if (!isPathInside(realRoot, targetPath) || targetPath === realRoot) {
      throw new TypeError(`Storage directory escapes the configured root: ${relativeDirectory}`);
    }

    await fileSystem.mkdir(targetPath, { recursive: true });
    const realTarget = await fileSystem.realpath(targetPath);
    if (!isPathInside(realRoot, realTarget) || realTarget === realRoot) {
      throw new Error(`Storage directory resolves outside the configured root: ${relativeDirectory}`);
    }

    created.push({
      relativePath: relativeDirectory,
      absolutePath: realTarget,
    });
  }

  return {
    rootPath: realRoot,
    directories: created,
    ensuredCount: created.length,
  };
}
