const SKIP_DIRECTORIES = new Set([
  ".git", ".svn", ".hg", "node_modules", "vendor", "dist", "build", "coverage",
  ".next", ".nuxt", ".venv", "venv", "__pycache__", ".idea", ".vscode", ".cache",
  "target", "out", "tmp", "temp",
]);
const TEXT_EXTENSIONS = new Set([
  ".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py", ".java", ".c", ".h", ".cpp",
  ".hpp", ".cs", ".go", ".rs", ".php", ".rb", ".kt", ".swift", ".dart", ".vue",
  ".svelte", ".prisma", ".graphql", ".sh", ".bash", ".ps1", ".bat", ".sql",
  ".json", ".jsonc", ".yaml", ".yml", ".toml", ".ini", ".properties", ".xml",
  ".md", ".mdx", ".rst", ".txt", ".log", ".html", ".htm", ".css", ".scss",
  ".csv", ".tsv",
]);
const TEXT_FILE_NAMES = new Set([
  "Dockerfile", "Makefile", "Procfile", "Justfile", "LICENSE", "NOTICE",
  ".gitignore", ".gitattributes", ".editorconfig", ".npmrc", ".nvmrc",
  ".env.example", ".env.sample", ".env.template",
]);
const SECRET_FILE = /(^|\/)(\.env(?!\.example$|\.sample$|\.template$)[^/]*|id_rsa|id_ed25519|credentials?(\.json)?|secrets?[^/]*|.*\.(pem|key|p12|pfx|keystore|jks|cer|crt))$/i;
const SECRET_SEGMENT = /(^|\/)(secrets?|credentials?)(\/|$)/i;
const SECRET_NAME = /(^|[-_.])(secret|credential|password|private[-_.]?key)([-_.]|$)/i;

function fail(message, code = "GITHUB_REPOSITORY_INPUT_INVALID", statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}

function validateRepositoryPart(value, label) {
  const result = String(value ?? "").trim();
  if (!result || result.length > 100 || !/^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(result)
    || result === "." || result === "..") {
    fail(`${label} is invalid.`);
  }
  return result;
}

function validatePath(value = "") {
  const result = String(value ?? "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (result.length > 500 || (result && result.split("/").some((part) => !part || part === "." || part === ".."))) {
    fail("A normalized repository-relative path is required.");
  }
  return result;
}

function shouldSkipPath(relativePath) {
  const normalized = relativePath.replace(/\\/g, "/");
  const parts = normalized.split("/");
  const baseName = parts.at(-1) || "";
  const isSafeEnvironmentExample = /^\.env\.(?:example|sample|template)$/i.test(baseName);
  return (!isSafeEnvironmentExample && SECRET_FILE.test(normalized))
    || SECRET_SEGMENT.test(normalized)
    || SECRET_NAME.test(baseName)
    || parts.some((part) => SKIP_DIRECTORIES.has(part.toLowerCase()));
}

function isTextFile(entry) {
  const name = String(entry?.name ?? "");
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".")).toLowerCase() : "";
  return TEXT_FILE_NAMES.has(name) || TEXT_EXTENSIONS.has(extension);
}

function safeRepository(value = {}) {
  return Object.freeze({
    id: value.id ?? null,
    name: value.name ?? null,
    full_name: value.full_name ?? null,
    description: value.description ?? null,
    html_url: value.html_url ?? null,
    default_branch: value.default_branch ?? null,
    private: value.private ?? null,
    archived: value.archived ?? null,
  });
}

export function createGitHubRepositoryReader({ client, limits: customLimits = {} } = {}) {
  if (!client || typeof client !== "object") {
    throw new TypeError("An authenticated GitHub REST client is required.");
  }
  for (const method of ["getRepository", "listRepositoryContents", "getFileContents"]) {
    if (typeof client[method] !== "function") {
      throw new TypeError(`GitHub REST client must implement ${method}().`);
    }
  }

  const limits = Object.freeze({
    maxDepth: 10,
    maxEntries: 1000,
    maxDirectories: 100,
    maxFiles: 300,
    maxFileBytes: 100_000,
    maxTotalReadBytes: 5 * 1024 * 1024,
    maxTotalTextCharacters: 100_000,
    ...customLimits,
  });
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new TypeError(`GitHub repository reader limit ${name} must be a positive safe integer.`);
    }
  }

  async function read({ owner, repo, ref, path: requestedPath = "" } = {}) {
    const repositoryOwner = validateRepositoryPart(owner, "Repository owner");
    const repositoryName = validateRepositoryPart(repo, "Repository name");
    const startPath = validatePath(requestedPath);
    const repositoryResult = await client.getRepository({ owner: repositoryOwner, repo: repositoryName });
    const selectedRef = String(ref ?? repositoryResult?.default_branch ?? "").trim();
    if (!selectedRef || selectedRef.length > 255 || /[\u0000-\u001f\u007f]/.test(selectedRef)) {
      fail("A valid Git reference is required.", "GITHUB_REPOSITORY_REF_INVALID");
    }

    const files = [];
    const skipped = [];
    const fileTree = [];
    let discoveredEntries = 0;
    let directoriesRead = 0;
    let readBytes = 0;
    let textCharacters = 0;

    async function walk(directoryPath, depth) {
      if (depth > limits.maxDepth) {
        skipped.push({ path: directoryPath, reason: "directory-depth-limit" });
        return;
      }
      if (directoriesRead >= limits.maxDirectories) {
        skipped.push({ path: directoryPath, reason: "directory-count-limit" });
        return;
      }
      directoriesRead += 1;
      const entries = await client.listRepositoryContents({
        owner: repositoryOwner,
        repo: repositoryName,
        path: directoryPath,
        ref: selectedRef,
      });
      const orderedEntries = (Array.isArray(entries) ? entries : [])
        .slice()
        .sort((a, b) => String(a?.name ?? "").localeCompare(String(b?.name ?? ""), "en"));

      for (const entry of orderedEntries) {
        const entryPath = String(entry?.path ?? "");
        let normalizedEntryPath = "";
        try {
          normalizedEntryPath = validatePath(entryPath);
        } catch {
          skipped.push({ path: entryPath || directoryPath, reason: "invalid-repository-path" });
          continue;
        }
        if (!entryPath || normalizedEntryPath !== entryPath) {
          skipped.push({ path: entryPath || directoryPath, reason: "invalid-repository-path" });
          continue;
        }
        discoveredEntries += 1;
        if (discoveredEntries > limits.maxEntries) {
          skipped.push({ path: entryPath, reason: "entry-count-limit" });
          continue;
        }
        if (shouldSkipPath(entryPath)) {
          skipped.push({ path: entryPath, reason: "excluded-path" });
          continue;
        }
        if (entry.type === "dir") {
          await walk(entryPath, depth + 1);
          continue;
        }
        if (entry.type !== "file") {
          skipped.push({ path: entryPath, reason: "unsupported-entry-type" });
          continue;
        }
        if (!isTextFile(entry)) {
          skipped.push({ path: entryPath, reason: "non-text-file-type" });
          continue;
        }
        if (files.length >= limits.maxFiles) {
          skipped.push({ path: entryPath, reason: "file-count-limit" });
          continue;
        }
        if (Number.isSafeInteger(entry.size) && entry.size > limits.maxFileBytes) {
          skipped.push({ path: entryPath, reason: "file-size-limit" });
          continue;
        }
        if (Number.isSafeInteger(entry.size) && readBytes + entry.size > limits.maxTotalReadBytes) {
          skipped.push({ path: entryPath, reason: "total-read-size-limit" });
          continue;
        }
        if (readBytes >= limits.maxTotalReadBytes) {
          skipped.push({ path: entryPath, reason: "total-read-size-limit" });
          continue;
        }

        try {
          const result = await client.getFileContents({
            owner: repositoryOwner,
            repo: repositoryName,
            path: entryPath,
            ref: selectedRef,
          });
          const content = typeof result?.content === "string" ? result.content : "";
          const bytes = Buffer.byteLength(content, "utf8");
          if (bytes > limits.maxFileBytes) {
            skipped.push({ path: entryPath, reason: "file-size-limit" });
            continue;
          }
          if (readBytes + bytes > limits.maxTotalReadBytes) {
            skipped.push({ path: entryPath, reason: "total-read-size-limit" });
            continue;
          }
          readBytes += bytes;
          if (content.includes("\u0000") || content.includes("\uFFFD")) {
            skipped.push({ path: entryPath, reason: "binary-or-invalid-text-content" });
            continue;
          }
          const remaining = limits.maxTotalTextCharacters - textCharacters;
          if (remaining <= 0) {
            skipped.push({ path: entryPath, reason: "total-text-limit" });
            continue;
          }
          const text = content.trim().slice(0, remaining);
          if (!text) {
            skipped.push({ path: entryPath, reason: "empty-content" });
            continue;
          }
          textCharacters += text.length;
          fileTree.push(entryPath);
          files.push(Object.freeze({
            path: entryPath,
            name: String(entry.name ?? entryPath.split("/").at(-1)),
            sha: result?.sha ?? entry.sha ?? null,
            sizeBytes: bytes,
            text,
            wasTruncated: text.length < content.trim().length,
          }));
        } catch (error) {
          skipped.push({
            path: entryPath,
            reason: "file-read-failed",
            code: typeof error?.code === "string" ? error.code : "GITHUB_FILE_READ_FAILED",
          });
        }
      }
    }

    await walk(startPath, 0);
    const sourceSections = files
      .map((file) => `\n\n===== FILE: ${file.path} =====\n${file.text}`)
      .join("");
    const text = (
      `GITHUB REPOSITORY: ${repositoryResult?.full_name ?? `${repositoryOwner}/${repositoryName}`}\n`
      + `BRANCH: ${selectedRef}\n`
      + `PROJECT FILE TREE (included text files: ${fileTree.length})\n${fileTree.join("\n")}\n\nPROJECT CONTENT`
      + sourceSections
    ).slice(0, limits.maxTotalTextCharacters + 1000);

    return Object.freeze({
      repository: safeRepository(repositoryResult),
      ref: selectedRef,
      rootPath: startPath,
      summary: Object.freeze({
        discoveredEntries,
        directoriesRead,
        includedFiles: files.length,
        skippedFiles: skipped.length,
        readBytes,
        textCharacters,
        wasTruncated: skipped.some((item) => item.reason.includes("limit"))
          || files.some((file) => file.wasTruncated),
      }),
      fileTree: Object.freeze(fileTree),
      files: Object.freeze(files),
      skipped: Object.freeze(skipped),
      text,
    });
  }

  return Object.freeze({ read, limits });
}
