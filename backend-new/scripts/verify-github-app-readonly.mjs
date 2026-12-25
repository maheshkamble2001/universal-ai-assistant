
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const API_BASE = "https://api.github.com";
const API_VERSION = "2022-11-28";

const rl = readline.createInterface({
  input,
  output,
});

async function ask(question, envName) {
  const envValue = process.env[envName]?.trim();

  if (envValue) {
    return envValue;
  }

  return (await rl.question(question)).trim();
}

async function getConfig() {
  console.log("\n========== GitHub App Configuration ==========\n");

  const appId = await ask(
    "GitHub App ID: ",
    "GITHUB_APP_ID"
  );

  const privateKeyPath = await ask(
    "Private key file path: ",
    "GITHUB_PRIVATE_KEY_PATH"
  );

  const repository = await ask(
    "Repository (owner/repo): ",
    "GITHUB_REPOSITORY"
  );

  if (!appId || !privateKeyPath || !repository) {
    throw new Error("All configuration values are required.");
  }

  if (!/^\d+$/.test(appId)) {
    throw new Error("GitHub App ID must contain digits only.");
  }

  const match = repository.match(
    /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/
  );

  if (!match) {
    throw new Error(
      "Repository must be in owner/repository format."
    );
  }

  return {
    appId,
    privateKeyPath: path.resolve(privateKeyPath),
    repository,
    owner: match[1],
    repo: match[2],
  };
}

function createAppJwt(appId, privateKey) {
  const now = Math.floor(Date.now() / 1000);

  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");

  const header = encode({
    alg: "RS256",
    typ: "JWT",
  });

  const payload = encode({
    iat: now - 60,
    exp: now + 8 * 60,
    iss: appId,
  });

  const unsignedToken = `${header}.${payload}`;

  const signer = crypto.createSign("RSA-SHA256");

  signer.update(unsignedToken);
  signer.end();

  const signature = signer
    .sign(privateKey)
    .toString("base64url");

  return `${unsignedToken}.${signature}`;
}

async function githubRequest(endpoint, token, options = {}) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": API_VERSION,
      "Content-Type": "application/json",
      ...options.headers,
    },
    signal: AbortSignal.timeout(20000),
  });

  const responseText = await response.text();

  let data;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { message: responseText };
  }

  if (!response.ok) {
    const error = new Error(
      `GitHub API error (${response.status}): ${
        data.message || "Unknown error"
      }`
    );

    error.status = response.status;

    throw error;
  }

  return data;
}

async function main() {
  const config = await getConfig();

  console.log("\n========== Configuration Check ==========\n");

  console.log("App ID: Provided");
  console.log("Private key path:", config.privateKeyPath);
  console.log("Repository:", config.repository);

  if (!fs.existsSync(config.privateKeyPath)) {
    throw new Error(
      `Private key file not found: ${config.privateKeyPath}`
    );
  }

  const privateKey = fs.readFileSync(
    config.privateKeyPath,
    "utf8"
  );

  if (
    !privateKey.includes("BEGIN") ||
    !privateKey.includes("PRIVATE KEY")
  ) {
    throw new Error("Invalid PEM private key file.");
  }

  console.log("\nPrivate key file: Found");
  console.log("\n========== Authentication ==========\n");

  console.log("Creating GitHub App JWT...");

  const appJwt = createAppJwt(
    config.appId,
    privateKey
  );

  console.log("GitHub App JWT created successfully.");

  console.log("\nChecking repository installation...");

  const installation = await githubRequest(
    `/repos/${config.owner}/${config.repo}/installation`,
    appJwt
  );

  if (!installation.id) {
    throw new Error(
      "GitHub App installation ID was not returned."
    );
  }

  console.log("Installation found:", installation.id);

  console.log("\nCreating installation access token...");

  const tokenResult = await githubRequest(
    `/app/installations/${installation.id}/access_tokens`,
    appJwt,
    {
      method: "POST",
      body: JSON.stringify({}),
    }
  );

  if (!tokenResult.token) {
    throw new Error(
      "GitHub did not return an installation access token."
    );
  }

  console.log("Installation access token created.");

  console.log("\nChecking repository access...");

  const repositoryInfo = await githubRequest(
    `/repos/${config.owner}/${config.repo}`,
    tokenResult.token
  );

  console.log("\n========== Verification Successful ==========\n");

  console.log({
    repository: repositoryInfo.full_name,
    private: repositoryInfo.private,
    defaultBranch: repositoryInfo.default_branch,
    installationId: installation.id,
    tokenExpiresAt: tokenResult.expires_at,
    grantedPermissions: tokenResult.permissions,
    repositoryFilesChanged: false,
    commitsCreated: false,
  });

  console.log("\nGitHub App authentication successful.");
  console.log("Repository read access verified.");
  console.log("No repository files were modified.");
}

main()
  .catch((error) => {
    console.error("\n========== Verification Failed ==========\n");
    console.error(error.message);

    if (error.status === 401) {
      console.error(
        "\nCheck App ID and ensure the PEM belongs to the same GitHub App."
      );
    }

    if (error.status === 403) {
      console.error(
        "\nCheck GitHub App permissions and installation access."
      );
    }

    if (error.status === 404) {
      console.error(
        "\nCheck whether the GitHub App is installed on this repository."
      );
    }

    process.exitCode = 1;
  })
  .finally(() => {
    rl.close();
  });
