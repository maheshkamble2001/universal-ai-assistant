const SKIP_DIRECTORIES = new Set([
  ".git", ".svn", ".hg", "node_modules", "dist", "build", "coverage",
  ".next", ".nuxt", "vendor", "target", ".venv", "venv", "__pycache__",
  ".idea", ".vscode", ".cache", "out", "tmp", "temp"
]);
const SECRET_FILE = /(^|\/)(\.env(?!\.example$|\.sample$|\.template$)[^/]*|id_rsa|id_ed25519|credentials?(\.json)?|secrets?[^/]*|.*\.(pem|key|p12|pfx|keystore|jks|cer|crt))$/i;
const SECRET_SEGMENT = /(^|\/)(secrets?|credentials?)(\/|$)/i;
const SECRET_NAME = /(^|[-_.])(secret|credential|password|private[-_.]?key)([-_.]|$)/i;

function fail(message, code, statusCode = 400) {
  return Object.assign(new Error(message), { code, statusCode });
}

function validateLimits(limits) {
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new TypeError(`GitHub repository reader limit ${name} must be a positive safe integer.`);
    }
  }
}

function isSensitivePath(value) {
  const normalized = String(value).replace(/\\/g, "/");
  const parts = normalized.split("/");
  const baseName = parts.at(-1) || "";
  return SECRET_FILE.test(normalized)
    || SECRET_SEGMENT.test(normalized)
    || SECRET_NAME.test(baseName)
    || parts.some((part) => SKIP_DIRECTORIES.has(part.toLowerCase()));
}

function normalizeFilePath(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("A repository file path is required.");
  }
  const normalized = value.trim().replace(/\\/g, "/");
  const segments = normalized.split("/");
  if (normalized.startsWith("/") || segments.some((part) => !part || part === "." || part === "..")) {
    throw fail("The repository file path is invalid.", "GITHUB_REPOSITORY_PATH_INVALID");
  }
  if (isSensitivePath(normalized)) {
    throw fail("The requested repository path is excluded by the security policy.", "GITHUB_REPOSITORY_PATH_BLOCKED", 403);
  }
  return normalized;
}

export function createGitHubRepositoryReader({
  githubClient,
  limits: customLimits = {},
} = {}) {
  if (!githubClient || typeof githubClient.getRepository !== "function"
    || typeof githubClient.listRepositoryContents !== "function"
    || typeof githubClient.getFileContents !== "function") {
    throw new TypeError("A compatible GitHub REST client is required.");
  }

  const limits = Object.freeze({
    maxDepth: 10,
    maxEntries: 1000,
    maxDirectoryReads: 100,
    maxFileBytes: 512 * 1024,
    maxTextCharacters: 100_000,
    ...customLimits,
  });
  validateLimits(limits);

  async function listTree({ owner, repo, branch } = {}) {
    if (typeof owner !== "string" || !owner.trim()
      || typeof repo !== "string" || !repo.trim()) {
      throw new TypeError("GitHub repository owner and name are required.");
    }

    const repository = await githubClient.getRepository({ owner, repo });
    const selectedBranch = String(branch || repository.default_branch || "").trim();
    if (!selectedBranch) {
      throw fail("A repository branch could not be determined.", "GITHUB_BRANCH_REQUIRED");
    }

    const queue = [{ path: "", depth: 0 }];
    const entries = [];
    let truncated = false;
    let directoryReads = 0;

    while (queue.length > 0) {
      if (directoryReads >= limits.maxDirectoryReads) {
        truncated = true;
        break;
      }
      const current = queue.shift();
      directoryReads += 1;
      const children = await githubClient.listRepositoryContents({
        owner,
        repo,
        path: current.path,
        ref: selectedBranch,
      });

      if (!Array.isArray(children)) {
        throw fail("GitHub returned an invalid directory listing.", "GITHUB_DIRECTORY_RESPONSE_INVALID", 502);
      }

      for (const item of children) {
        if (!item || typeof item.path !== "string" || typeof item.type !== "string") continue;
        if (isSensitivePath(item.path)) continue;
        if (!["file", "dir"].includes(item.type)) continue;

        if (entries.length >= limits.maxEntries) {
          truncated = true;
          break;
        }

        const entry = Object.freeze({
          path: item.path,
          name: item.name || item.path.split("/").at(-1),
          type: item.type === "dir" ? "directory" : "file",
          size: Number.isSafeInteger(item.size) ? item.size : null,
          sha: typeof item.sha === "string" ? item.sha : null,
          url: typeof item.html_url === "string" ? item.html_url : null,
        });
        entries.push(entry);

        if (item.type === "dir") {
          if (current.depth < limits.maxDepth) {
            queue.push({ path: item.path, depth: current.depth + 1 });
          } else {
            truncated = true;
          }
        }
      }

      if (truncated) break;
    }

    entries.sort((a, b) => a.path.localeCompare(b.path));

    return Object.freeze({
      repository: repository.full_name || `${owner}/${repo}`,
      branch: selectedBranch,
      defaultBranch: repository.default_branch || null,
      summary: Object.freeze({
        directories: entries.filter((entry) => entry.type === "directory").length,
        files: entries.filter((entry) => entry.type === "file").length,
        entries: entries.length,
        truncated,
      }),
      entries: Object.freeze(entries),
    });
  }

  async function readFile({ owner, repo, path, branch } = {}) {
    if (typeof owner !== "string" || !owner.trim()
      || typeof repo !== "string" || !repo.trim()) {
      throw new TypeError("GitHub repository owner and name are required.");
    }

    const safePath = normalizeFilePath(path);
    const repository = await githubClient.getRepository({ owner, repo });
    const selectedBranch = String(branch || repository.default_branch || "").trim();
    if (!selectedBranch) {
      throw fail("A repository branch could not be determined.", "GITHUB_BRANCH_REQUIRED");
    }

    const file = await githubClient.getFileContents({
      owner,
      repo,
      path: safePath,
      ref: selectedBranch,
    });

    if (Number.isSafeInteger(file.size) && file.size > limits.maxFileBytes) {
      throw fail("The requested file exceeds the configured read-size limit.", "GITHUB_FILE_SIZE_LIMIT", 413);
    }

    const content = String(file.content ?? "");
    if (content.includes("\u0000")) {
      throw fail("Binary files cannot be read as source text.", "GITHUB_BINARY_FILE_UNSUPPORTED", 415);
    }

    const byteLength = Buffer.byteLength(content, "utf8");
    if (byteLength > limits.maxFileBytes) {
      throw fail("The requested file exceeds the configured read-size limit.", "GITHUB_FILE_SIZE_LIMIT", 413);
    }

    const text = content.slice(0, limits.maxTextCharacters);

    return Object.freeze({
      repository: repository.full_name || `${owner}/${repo}`,
      branch: selectedBranch,
      path: safePath,
      sha: file.sha || null,
      url: file.html_url || null,
      sizeBytes: Number.isSafeInteger(file.size) ? file.size : byteLength,
      text,
      wasTruncated: text.length < content.length,
    });
  }

  return Object.freeze({ listTree, readFile, limits });
}
