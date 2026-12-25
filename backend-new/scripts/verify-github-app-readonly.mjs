import { readFile } from "node:fs/promises";
import path from "node:path";
import { createSign } from "node:crypto";

const API_BASE = "https://api.github.com";
const API_VERSION = "2022-11-28";

function requiredEnv(name) {
  const value = String(process.env[name] ?? "").trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function githubRequest(endpoint, { token, method = "GET", body } = {}) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": API_VERSION,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20_000),
    redirect: "error",
  });

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`GitHub returned a non-JSON response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const message = typeof data.message === "string" ? data.message : "GitHub API request failed.";
    const error = new Error(`GitHub API request failed (HTTP ${response.status}): ${message}`);
    error.status = response.status;
    throw error;
  }

  return data;
}

async function main() {
  const appId = requiredEnv("GITHUB_APP_ID");
  if (!/^\d+$/.test(appId)) {
    throw new Error("GITHUB_APP_ID must contain only digits.");
  }

  const privateKeyPath = path.resolve(requiredEnv("GITHUB_PRIVATE_KEY_PATH"));
  const repository = requiredEnv("GITHUB_REPOSITORY");
  const match = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(repository);
  if (!match) {
    throw new Error("GITHUB_REPOSITORY must use owner/repository format.");
  }
  const [, owner, repo] = match;

  const privateKey = await readFile(privateKeyPath, "utf8");
  if (!privateKey.includes("BEGIN") || !privateKey.includes("PRIVATE KEY")) {
    throw new Error("The configured private key file does not look like a PEM private key.");
  }

  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsignedJwt = [
    encode({ alg: "RS256", typ: "JWT" }),
    encode({ iat: now - 60, exp: now + 8 * 60, iss: appId }),
  ].join(".");
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const appJwt = `${unsignedJwt}.${signer.sign(privateKey).toString("base64url")}`;

  console.log("1/3 GitHub App JWT created locally. The JWT will not be printed.");

  let installation;
  try {
    installation = await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/installation`,
      { token: appJwt },
    );
  } catch (error) {
    if (error.status === 404) {
      throw new Error(
        "GitHub App installation was not found for this repository. Check that the App is installed on this account and that this repository is selected.",
      );
    }
    throw error;
  }

  if (!Number.isInteger(installation.id)) {
    throw new Error("GitHub did not return a valid installation ID.");
  }
  console.log(`2/3 Installation found (ID: ${installation.id}).`);

  const tokenResult = await githubRequest(
    `/app/installations/${installation.id}/access_tokens`,
    { token: appJwt, method: "POST", body: {} },
  );
  if (typeof tokenResult.token !== "string" || !tokenResult.token) {
    throw new Error("GitHub did not return an installation access token.");
  }

  const repoInfo = await githubRequest(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { token: tokenResult.token },
  );

  console.log("3/3 Repository read succeeded.");
  console.log(JSON.stringify({
    success: true,
    repository: repoInfo.full_name,
    private: repoInfo.private,
    defaultBranch: repoInfo.default_branch,
    installationId: installation.id,
    tokenExpiresAt: tokenResult.expires_at ?? null,
    grantedPermissions: tokenResult.permissions ?? {},
    operationsPerformed: ["GET installation", "POST create installation access token", "GET repository"],
    repositoryFilesChanged: false,
    commitsCreated: false,
  }, null, 2));
}

main().catch((error) => {
  console.error("GitHub App verification failed:", error.message);
  process.exitCode = 1;
});
