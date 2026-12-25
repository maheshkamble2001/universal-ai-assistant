const API_BASE = "https://api.github.com";
const API_VERSION = "2022-11-28";

function encodePath(value) {
  return String(value).split("/").map(encodeURIComponent).join("/");
}

function validateRepositoryPath(value = "") {
  const normalized = String(value ?? "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (normalized && normalized.split("/").some((part) => !part || part === "." || part === "..")) {
    throw Object.assign(new Error("A normalized repository-relative path is required."), {
      code: "GITHUB_RESOURCE_INPUT_INVALID",
      statusCode: 400,
    });
  }
  return normalized;
}

export function createGitHubRESTClient({ token, fetchImpl = globalThis.fetch } = {}) {
  const credential = String(token || "").trim();
  if (!credential) throw new TypeError("A GitHub token is required.");
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible implementation is required.");

  async function request(path, query = {}) {
    const url = new URL(`${API_BASE}${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    const response = await fetchImpl(url, {
      method: "GET",
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${credential}`,
        "x-github-api-version": API_VERSION,
      },
      redirect: "error",
    });
    if (!response.ok) {
      const error = Object.assign(new Error(`GitHub request failed with status ${response.status}.`), {
        code: response.status === 404 ? "GITHUB_RESOURCE_NOT_FOUND"
          : response.status === 401 || response.status === 403 ? "GITHUB_AUTH_OR_PERMISSION_FAILED"
            : "GITHUB_REQUEST_FAILED",
        statusCode: response.status === 404 ? 404 : response.status === 401 || response.status === 403 ? 502 : 502,
      });
      throw error;
    }
    return response.json();
  }

  return Object.freeze({
    getRepository: ({ owner, repo }) => request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`),
    async listRepositoryBranches({ owner, repo, perPage = 100, maxPages = 10 } = {}) {
      if (!Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100
        || !Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 10) {
        throw Object.assign(new Error("Safe GitHub branch pagination limits are required."), {
          code: "GITHUB_RESOURCE_INPUT_INVALID",
          statusCode: 400,
        });
      }
      const branches = [];
      for (let page = 1; page <= maxPages; page += 1) {
        const result = await request(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`,
          { per_page: perPage, page },
        );
        if (!Array.isArray(result)) {
          throw Object.assign(new Error("GitHub returned an invalid branch list."), {
            code: "GITHUB_BRANCH_LIST_INVALID",
            statusCode: 502,
          });
        }
        branches.push(...result.map((branch) => ({
          name: typeof branch?.name === "string" ? branch.name : null,
          commitSha: typeof branch?.commit?.sha === "string" ? branch.commit.sha : null,
          protected: Boolean(branch?.protected),
        })).filter((branch) => branch.name));
        if (result.length < perPage) break;
      }
      return branches;
    },
    listIssues: ({ owner, repo, state = "open", perPage = 30 }) =>
      request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`, { state, per_page: perPage }),
    getIssue: ({ owner, repo, issueNumber }) =>
      request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${issueNumber}`),
    listPullRequests: ({ owner, repo, state = "open", perPage = 30 }) =>
      request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`, { state, per_page: perPage }),
    getPullRequest: ({ owner, repo, pullNumber }) =>
      request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${pullNumber}`),
    async listRepositoryContents({ owner, repo, path = "", ref } = {}) {
      const safePath = validateRepositoryPath(path);
      const suffix = safePath ? `/${encodePath(safePath)}` : "";
      const result = await request(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${suffix}`,
        { ref },
      );
      if (!Array.isArray(result)) {
        throw Object.assign(new Error("The requested GitHub path is not a directory."), {
          code: "GITHUB_DIRECTORY_NOT_FOUND",
          statusCode: 404,
        });
      }
      return result.map((entry) => ({
        name: entry?.name ?? null,
        path: entry?.path ?? null,
        type: entry?.type ?? null,
        sha: entry?.sha ?? null,
        size: Number.isSafeInteger(entry?.size) ? entry.size : null,
        html_url: entry?.html_url ?? null,
      }));
    },
    async getFileContents({ owner, repo, path, ref }) {
      const safePath = validateRepositoryPath(path);
      if (!safePath) {
        throw Object.assign(new Error("A repository file path is required."), {
          code: "GITHUB_RESOURCE_INPUT_INVALID",
          statusCode: 400,
        });
      }
      const result = await request(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodePath(safePath)}`, { ref });
      if (Array.isArray(result) || result?.type !== "file") {
        throw Object.assign(new Error("The requested GitHub path is not a single file."), { code: "GITHUB_FILE_NOT_FOUND", statusCode: 404 });
      }
      const content = result.encoding === "base64" && typeof result.content === "string"
        ? Buffer.from(result.content.replace(/\\s/g, ""), "base64").toString("utf8")
        : typeof result.content === "string" ? result.content : "";
      return { path: result.path, sha: result.sha, html_url: result.html_url, content, encoding: "utf-8" };
    },
  });
}
