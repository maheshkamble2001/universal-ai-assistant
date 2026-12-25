import { readFile } from "node:fs/promises";
import { createGitHubAppInstallationTokenService } from "./createGitHubAppInstallationTokenService.js";
import { createGitHubRepositoryReader } from "./createGitHubRepositoryReader.js";
import { createGitHubRESTClient } from "../../task-collections/infrastructure/createGitHubRESTClient.js";

export async function createGitHubRepositoryRuntime({
  appId,
  privateKeyPath,
  fetchImpl = globalThis.fetch,
  readFileImpl = readFile,
  limits,
} = {}) {
  const normalizedAppId = String(appId ?? "").trim();
  const normalizedPrivateKeyPath = String(privateKeyPath ?? "").trim();

  if (!normalizedAppId && !normalizedPrivateKeyPath) return null;
  if (!normalizedAppId || !normalizedPrivateKeyPath) {
    throw new TypeError("Both GitHub App ID and private key path are required.");
  }
  if (typeof readFileImpl !== "function") {
    throw new TypeError("A file-reading implementation is required.");
  }

  const privateKey = await readFileImpl(normalizedPrivateKeyPath, "utf8");
  const tokenService = createGitHubAppInstallationTokenService({
    appId: normalizedAppId,
    privateKey,
    fetchImpl,
  });

  async function readRepository({ owner, repo, ref, path } = {}) {
    const token = await tokenService.getToken({ owner, repo });
    const client = createGitHubRESTClient({ token, fetchImpl });
    const reader = createGitHubRepositoryReader({ client, limits });
    return reader.read({ owner, repo, ref, path });
  }

  return Object.freeze({
    enabled: true,
    readRepository,
    clearTokenCache: tokenService.clearCache,
  });
}
