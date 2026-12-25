import { createSign } from "node:crypto";

const API_BASE = "https://api.github.com";
const API_VERSION = "2022-11-28";
const TOKEN_REFRESH_MARGIN_MS = 60_000;

function base64Url(value) {
  return Buffer.from(value).toString("base64url");
}

function createAppJWT({ appId, privateKey, now = Date.now }) {
  const issuedAt = Math.floor(now() / 1000) - 60;
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(JSON.stringify({
    iat: issuedAt,
    exp: issuedAt + 9 * 60,
    iss: appId,
  }));
  const unsigned = header + "." + payload;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  return unsigned + "." + signer.sign(privateKey, "base64url");
}

export function createGitHubAppInstallationTokenService({
  appId,
  privateKey,
  fetchImpl = globalThis.fetch,
  now = Date.now,
} = {}) {
  const applicationId = String(appId ?? "").trim();
  const signingKey = String(privateKey ?? "").trim();

  if (!applicationId) throw new TypeError("A GitHub App ID is required.");
  if (!signingKey.includes("BEGIN") || !signingKey.includes("PRIVATE KEY")) {
    throw new TypeError("A valid GitHub App private key is required.");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible implementation is required.");

  const cache = new Map();

  async function request(url, { method = "GET", token } = {}) {
    const response = await fetchImpl(url, {
      method,
      headers: {
        accept: "application/vnd.github+json",
        authorization: "Bearer " + token,
        "x-github-api-version": API_VERSION,
        ...(method === "POST" ? { "content-type": "application/json" } : {}),
      },
      ...(method === "POST" ? { body: "{}" } : {}),
      redirect: "error",
    });
    if (!response.ok) {
      const status = response.status;
      throw Object.assign(new Error("GitHub App authentication request failed with status " + status + "."), {
        code: status === 404 ? "GITHUB_APP_INSTALLATION_NOT_FOUND"
          : status === 401 || status === 403 ? "GITHUB_APP_AUTH_FAILED"
            : "GITHUB_APP_TOKEN_REQUEST_FAILED",
        statusCode: status === 404 ? 404 : 502,
      });
    }
    return response.json();
  }

  async function getToken({ owner, repo } = {}) {
    const repositoryOwner = String(owner ?? "").trim();
    const repositoryName = String(repo ?? "").trim();
    const validPart = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
    if (!validPart.test(repositoryOwner) || !validPart.test(repositoryName)
      || repositoryOwner === "." || repositoryOwner === ".."
      || repositoryName === "." || repositoryName === "..") {
      throw Object.assign(new Error("A valid GitHub owner and repository are required."), {
        code: "GITHUB_REPOSITORY_INPUT_INVALID",
        statusCode: 400,
      });
    }

    const cacheKey = repositoryOwner.toLowerCase() + "/" + repositoryName.toLowerCase();
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt - TOKEN_REFRESH_MARGIN_MS > now()) return cached.token;

    const appJWT = createAppJWT({ appId: applicationId, privateKey: signingKey, now });
    const installation = await request(
      API_BASE + "/repos/" + encodeURIComponent(repositoryOwner) + "/" + encodeURIComponent(repositoryName) + "/installation",
      { token: appJWT },
    );
    if (!Number.isSafeInteger(installation?.id) || installation.id < 1) {
      throw Object.assign(new Error("GitHub App installation was not found for this repository."), {
        code: "GITHUB_APP_INSTALLATION_NOT_FOUND",
        statusCode: 404,
      });
    }

    const access = await request(
      API_BASE + "/app/installations/" + installation.id + "/access_tokens",
      { method: "POST", token: appJWT },
    );
    if (typeof access?.token !== "string" || !access.token.trim()) {
      throw Object.assign(new Error("GitHub did not return an installation access token."), {
        code: "GITHUB_APP_TOKEN_RESPONSE_INVALID",
        statusCode: 502,
      });
    }
    const expiresAt = Date.parse(access.expires_at);
    if (!Number.isFinite(expiresAt) || expiresAt <= now()) {
      throw Object.assign(new Error("GitHub returned an invalid installation token expiry."), {
        code: "GITHUB_APP_TOKEN_EXPIRY_INVALID",
        statusCode: 502,
      });
    }

    cache.set(cacheKey, { token: access.token, expiresAt });
    return access.token;
  }

  function clearCache() {
    cache.clear();
  }

  return Object.freeze({ getToken, clearCache });
}
