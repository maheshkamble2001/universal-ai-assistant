import fs from "node:fs/promises";
import path from "node:path";

const DEFAULT_LIMITS = Object.freeze({ maxEntries: 5000, maxDepth: 30, maxTotalBytes: 250 * 1024 * 1024 });
const MIME_BY_EXTENSION = Object.freeze({
  ".js": "text/javascript", ".mjs": "text/javascript", ".cjs": "text/javascript",
  ".ts": "text/typescript", ".tsx": "text/typescript", ".jsx": "text/javascript",
  ".json": "application/json", ".jsonc": "application/json", ".md": "text/markdown",
  ".txt": "text/plain", ".html": "text/html", ".htm": "text/html", ".css": "text/css",
  ".scss": "text/x-scss", ".xml": "application/xml", ".yml": "application/yaml",
  ".yaml": "application/yaml", ".toml": "application/toml", ".csv": "text/csv",
  ".sql": "application/sql", ".pdf": "application/pdf", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".wav": "audio/wav",
  ".mp4": "video/mp4", ".zip": "application/zip"
});
const CATEGORY_BY_EXTENSION = Object.freeze({
  ".js": "source-code", ".mjs": "source-code", ".cjs": "source-code", ".ts": "source-code",
  ".tsx": "source-code", ".jsx": "source-code", ".py": "source-code", ".java": "source-code",
  ".cs": "source-code", ".go": "source-code", ".rs": "source-code", ".php": "source-code",
  ".rb": "source-code", ".cpp": "source-code", ".c": "source-code", ".h": "source-code",
  ".json": "configuration", ".jsonc": "configuration", ".yml": "configuration", ".yaml": "configuration",
  ".toml": "configuration", ".ini": "configuration", ".env": "configuration",
  ".md": "documentation", ".txt": "text", ".rst": "documentation",
  ".html": "web-asset", ".htm": "web-asset", ".css": "web-asset", ".scss": "web-asset",
  ".png": "image", ".jpg": "image", ".jpeg": "image", ".gif": "image", ".webp": "image", ".svg": "image",
  ".mp3": "audio", ".wav": "audio", ".mp4": "video", ".pdf": "document",
  ".docx": "document", ".xlsx": "spreadsheet", ".csv": "data", ".sql": "database"
});

function manifestError(message, code = "ARCHIVE_MANIFEST_INVALID", statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

function normalizeRelativePath(value) {
  return value.split(path.sep).join("/");
}

function getFileType(name, isDirectory) {
  if (isDirectory) return { extension: null, mimeType: "inode/directory", category: "directory" };
  const extension = path.extname(name).toLowerCase() || null;
  return {
    extension,
    mimeType: extension ? MIME_BY_EXTENSION[extension] ?? "application/octet-stream" : "application/octet-stream",
    category: extension ? CATEGORY_BY_EXTENSION[extension] ?? "other" : "other"
  };
}

export function createArchiveManifestUtility({ fileSystem = fs, limits: customLimits = {} } = {}) {
  const limits = Object.freeze({ ...DEFAULT_LIMITS, ...customLimits });
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value < 1) throw new TypeError(`Archive manifest limit ${name} must be a positive safe integer.`);
  }

  async function build({ extractionPath } = {}) {
    if (typeof extractionPath !== "string" || !extractionPath.trim()) {
      throw new TypeError("An extracted archive directory path is required.");
    }
    const root = await fileSystem.realpath(path.resolve(extractionPath));
    const rootStat = await fileSystem.lstat(root);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
      throw manifestError("Archive manifest source must be a real directory.");
    }

    const entries = [];
    const extensionCounts = {};
    const categoryCounts = {};
    let totalFileBytes = 0;

    async function walk(directory, depth) {
      if (depth > limits.maxDepth) {
        throw manifestError("Archive directory nesting exceeds the manifest depth limit.", "ARCHIVE_MANIFEST_DEPTH_LIMIT", 413);
      }
      const children = await fileSystem.readdir(directory, { withFileTypes: true });
      children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      for (const child of children) {
        const absolutePath = path.join(directory, child.name);
        const stat = await fileSystem.lstat(absolutePath);
        if (stat.isSymbolicLink()) {
          throw manifestError("Archive contains a symbolic link; manifest generation stopped.", "ARCHIVE_MANIFEST_SYMLINK_BLOCKED");
        }
        const isDirectory = stat.isDirectory();
        if (!isDirectory && !stat.isFile()) {
          throw manifestError("Archive contains an unsupported filesystem entry.", "ARCHIVE_MANIFEST_ENTRY_UNSUPPORTED");
        }
        const relativePath = normalizeRelativePath(path.relative(root, absolutePath));
        const entryDepth = depth + 1;
        const type = getFileType(child.name, isDirectory);
        const entry = Object.freeze({
          path: relativePath,
          name: child.name,
          kind: isDirectory ? "directory" : "file",
          depth: entryDepth,
          sizeBytes: isDirectory ? 0 : stat.size,
          extension: type.extension,
          mimeType: type.mimeType,
          category: type.category
        });
        entries.push(entry);
        if (entries.length > limits.maxEntries) {
          throw manifestError("Archive contains too many manifest entries.", "ARCHIVE_MANIFEST_ENTRY_LIMIT", 413);
        }
        if (!isDirectory) {
          totalFileBytes += stat.size;
          if (totalFileBytes > limits.maxTotalBytes) {
            throw manifestError("Archive manifest file sizes exceed the configured limit.", "ARCHIVE_MANIFEST_SIZE_LIMIT", 413);
          }
          const extensionKey = type.extension ?? "[no extension]";
          extensionCounts[extensionKey] = (extensionCounts[extensionKey] ?? 0) + 1;
          categoryCounts[type.category] = (categoryCounts[type.category] ?? 0) + 1;
        } else {
          await walk(absolutePath, entryDepth);
        }
      }
    }

    await walk(root, 0);
    entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    const files = entries.filter((entry) => entry.kind === "file");
    const directories = entries.filter((entry) => entry.kind === "directory");
    return Object.freeze({
      rootPath: root,
      entries: Object.freeze(entries),
      files: Object.freeze(files),
      directories: Object.freeze(directories),
      summary: Object.freeze({
        entryCount: entries.length,
        fileCount: files.length,
        directoryCount: directories.length,
        totalFileBytes,
        extensionCounts: Object.freeze(Object.fromEntries(Object.entries(extensionCounts).sort(([a], [b]) => a.localeCompare(b, "en")))),
        categoryCounts: Object.freeze(Object.fromEntries(Object.entries(categoryCounts).sort(([a], [b]) => a.localeCompare(b, "en"))))
      })
    });
  }

  return Object.freeze({ build, limits });
}
