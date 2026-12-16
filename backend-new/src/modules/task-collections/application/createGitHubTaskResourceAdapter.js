const MAX_PAGE_SIZE = 100;
const MAX_FILE_BYTES = 100_000;
const READ_OPERATIONS = new Set([
  "GET_REPOSITORY",
  "LIST_ISSUES",
  "GET_ISSUE",
  "LIST_PULL_REQUESTS",
  "GET_PULL_REQUEST",
  "GET_FILE_CONTENTS",
]);

function fail(message, code = "GITHUB_RESOURCE_INPUT_INVALID", statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}

function requiredText(value, label, max = 200) {
  const result = String(value ?? "").trim();
  if (!result || result.length > max) fail(`${label} is required and must not exceed ${max} characters.`);
  return result;
}

function repositoryInput(input = {}) {
  const owner = requiredText(input.owner, "Repository owner", 100);
  const repo = requiredText(input.repo, "Repository name", 100);
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(owner)
    || !/^[A-Za-z0-9._-]+$/.test(repo) || repo === "." || repo === "..") {
    fail("Repository owner or name has an invalid format.");
  }
  return { owner, repo };
}

function issueNumber(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) fail("A positive issue or pull request number is required.");
  return number;
}

function pageSize(value) {
  const number = value === undefined ? 30 : Number(value);
  if (!Number.isInteger(number) || number < 1 || number > MAX_PAGE_SIZE) {
    fail(`perPage must be between 1 and ${MAX_PAGE_SIZE}.`);
  }
  return number;
}

function projectRepository(value = {}) {
  return {
    id: value.id ?? null,
    name: value.name ?? null,
    full_name: value.full_name ?? null,
    description: value.description ?? null,
    html_url: value.html_url ?? null,
    default_branch: value.default_branch ?? null,
    private: value.private ?? null,
    archived: value.archived ?? null,
  };
}

function projectIssue(value = {}) {
  return {
    id: value.id ?? null,
    number: value.number ?? null,
    title: value.title ?? null,
    body: value.body ?? null,
    state: value.state ?? null,
    html_url: value.html_url ?? null,
    labels: Array.isArray(value.labels) ? value.labels.map((label) => typeof label === "string" ? label : label?.name).filter(Boolean) : [],
    user: value.user?.login ? { login: value.user.login } : null,
    created_at: value.created_at ?? null,
    updated_at: value.updated_at ?? null,
  };
}

function projectPullRequest(value = {}) {
  return {
    ...projectIssue(value),
    draft: value.draft ?? false,
    merged: value.merged ?? false,
    head: value.head?.ref ? { ref: value.head.ref } : null,
    base: value.base?.ref ? { ref: value.base.ref } : null,
  };
}

/**
 * Read-only GitHub adapter contract for task-assigned TOOL resources.
 * The host must inject an authenticated client implementing the documented
 * methods. This adapter never accepts arbitrary URLs or write operations.
 */
export function createGitHubTaskResourceAdapter({ client } = {}) {
  if (!client || typeof client !== "object") throw new TypeError("An authenticated GitHub client is required.");

  const methods = [
    "getRepository", "listIssues", "getIssue",
    "listPullRequests", "getPullRequest", "getFileContents",
  ];
  for (const method of methods) {
    if (typeof client[method] !== "function") {
      throw new TypeError(`GitHub client must implement ${method}().`);
    }
  }

  return Object.freeze({
    resourceType: "TOOL",
    resourceKey: "github",
    capabilities: Object.freeze([...READ_OPERATIONS]),
    async execute({ operation, input = {} } = {}) {
      const action = String(operation ?? "").trim().toUpperCase();
      if (!READ_OPERATIONS.has(action)) {
        fail("This GitHub operation is not supported by the read-only task adapter.", "GITHUB_OPERATION_NOT_ALLOWED", 403);
      }
      const repository = repositoryInput(input);
      switch (action) {
        case "GET_REPOSITORY": {
          const result = await client.getRepository(repository);
          return { operation: action, repository: projectRepository(result) };
        }
        case "LIST_ISSUES": {
          const result = await client.listIssues({
            ...repository,
            state: ["open", "closed", "all"].includes(input.state) ? input.state : "open",
            perPage: pageSize(input.perPage),
          });
          return { operation: action, items: (Array.isArray(result) ? result : []).map(projectIssue) };
        }
        case "GET_ISSUE": {
          const result = await client.getIssue({ ...repository, issueNumber: issueNumber(input.issueNumber) });
          return { operation: action, issue: projectIssue(result) };
        }
        case "LIST_PULL_REQUESTS": {
          const result = await client.listPullRequests({
            ...repository,
            state: ["open", "closed", "all"].includes(input.state) ? input.state : "open",
            perPage: pageSize(input.perPage),
          });
          return { operation: action, items: (Array.isArray(result) ? result : []).map(projectPullRequest) };
        }
        case "GET_PULL_REQUEST": {
          const result = await client.getPullRequest({ ...repository, pullNumber: issueNumber(input.pullNumber) });
          return { operation: action, pullRequest: projectPullRequest(result) };
        }
        case "GET_FILE_CONTENTS": {
          const filePath = requiredText(input.path, "File path", 500);
          if (filePath.startsWith("/") || filePath.split("/").some((part) => !part || part === "." || part === "..")) {
            fail("File path must be a normalized repository-relative path.");
          }
          const result = await client.getFileContents({ ...repository, path: filePath, ref: input.ref ? requiredText(input.ref, "File ref", 120) : undefined });
          const file = {
            path: result?.path ?? filePath,
            sha: result?.sha ?? null,
            html_url: result?.html_url ?? null,
            content: typeof result?.content === "string" ? result.content : null,
            encoding: result?.encoding ?? null,
          };
          if (Buffer.byteLength(file.content || "", "utf8") > MAX_FILE_BYTES) {
            fail("GitHub file content exceeds the 100 KB task-read limit.", "GITHUB_FILE_TOO_LARGE", 413);
          }
          return { operation: action, file };
        }
        default:
          fail("Unsupported GitHub operation.", "GITHUB_OPERATION_NOT_ALLOWED", 403);
      }
    },
  });
}
