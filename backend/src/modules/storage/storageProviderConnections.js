import { createHash, createHmac } from "node:crypto";

const PROVIDERS = new Set(["onedrive", "dropbox", "cloudflare-r2"]);

function required(env, name) {
  const value = env[name];
  if (typeof value !== "string" || !value.trim()) {
    const error = new Error(`Missing required storage configuration: ${name}`);
    error.code = "STORAGE_CONFIGURATION_MISSING";
    error.statusCode = 503;
    throw error;
  }
  return value.trim();
}

async function readJson(response, provider) {
  const body = await response.text();
  let data = {};
  try { data = body ? JSON.parse(body) : {}; } catch { data = {}; }
  if (!response.ok) {
    const error = new Error(`${provider} connection check failed (HTTP ${response.status}).`);
    error.code = "STORAGE_PROVIDER_REQUEST_FAILED";
    error.statusCode = response.status === 401 || response.status === 403 ? 502 : 503;
    throw error;
  }
  return data;
}

async function getOneDriveToken(env, fetchImpl) {
  const clientId = required(env, "ONEDRIVE_CLIENT_ID");
  const clientSecret = required(env, "ONEDRIVE_CLIENT_SECRET");
  const refreshToken = required(env, "ONEDRIVE_REFRESH_TOKEN");
  const tenant = (env.ONEDRIVE_TENANT_ID || "common").trim();
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
    scope: "offline_access Files.ReadWrite User.Read",
  });
  const response = await fetchImpl(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await readJson(response, "OneDrive OAuth");
  if (!data.access_token) throw new Error("OneDrive OAuth did not return an access token.");
  return data.access_token;
}

async function testOneDrive(env, fetchImpl) {
  const token = await getOneDriveToken(env, fetchImpl);
  const response = await fetchImpl("https://graph.microsoft.com/v1.0/me/drive?$select=id,name,driveType,quota", {
    headers: { authorization: `Bearer ${token}` },
  });
  const drive = await readJson(response, "OneDrive");
  return {
    providerKey: "onedrive",
    connected: true,
    accountContainer: drive.name || "OneDrive",
    driveType: drive.driveType || null,
    quotaBytes: Number.isFinite(drive.quota?.total) ? drive.quota.total : null,
    usedBytes: Number.isFinite(drive.quota?.used) ? drive.quota.used : null,
    usageSource: drive.quota ? "microsoft_graph_drive_quota" : null,
  };
}

async function getDropboxToken(env, fetchImpl) {
  const clientId = required(env, "DROPBOX_APP_KEY");
  const clientSecret = required(env, "DROPBOX_APP_SECRET");
  const refreshToken = required(env, "DROPBOX_REFRESH_TOKEN");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });
  const response = await fetchImpl("https://api.dropbox.com/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await readJson(response, "Dropbox OAuth");
  if (!data.access_token) throw new Error("Dropbox OAuth did not return an access token.");
  return data.access_token;
}

async function testDropbox(env, fetchImpl) {
  const token = await getDropboxToken(env, fetchImpl);
  const response = await fetchImpl("https://api.dropboxapi.com/2/users/get_space_usage", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: "null",
  });
  const usage = await readJson(response, "Dropbox");
  const quotaBytes = Number.isFinite(usage.allocation?.allocated) ? usage.allocation.allocated : null;
  const usedBytes = Number.isFinite(usage.used) ? usage.used : null;
  return {
    providerKey: "dropbox",
    connected: true,
    accountType: usage.allocation?.['.tag'] || null,
    quotaBytes,
    usedBytes,
    usageSource: quotaBytes !== null || usedBytes !== null ? "dropbox_get_space_usage" : null,
  };
}

function hmac(key, value, encoding) {
  return createHmac("sha256", key).update(value, "utf8").digest(encoding);
}

function signR2Request({ method, url, accessKeyId, secretAccessKey, now = new Date() }) {
  const amzDate = now.toISOString().replace(/[:-]|\\.\\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = createHash("sha256").update("").digest("hex");
  const host = url.host;
  const canonicalHeaders = `host:${host}\\nx-amz-content-sha256:${payloadHash}\\nx-amz-date:${amzDate}\\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    method,
    url.pathname,
    url.searchParams.toString(),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\\n");
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\\n");
  const dateKey = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const regionKey = hmac(dateKey, "auto");
  const serviceKey = hmac(regionKey, "s3");
  const signingKey = hmac(serviceKey, "aws4_request");
  const signature = hmac(signingKey, stringToSign, "hex");
  return {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

async function testCloudflareR2(env, fetchImpl) {
  const accountId = required(env, "CLOUDFLARE_R2_ACCOUNT_ID");
  if (!/^[a-f0-9]{32}$/i.test(accountId)) {
    throw new Error("CLOUDFLARE_R2_ACCOUNT_ID must be a 32-character account identifier.");
  }
  const accessKeyId = required(env, "CLOUDFLARE_R2_ACCESS_KEY_ID");
  const secretAccessKey = required(env, "CLOUDFLARE_R2_SECRET_ACCESS_KEY");
  const bucket = required(env, "CLOUDFLARE_R2_BUCKET");
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) {
    throw new Error("CLOUDFLARE_R2_BUCKET must be a valid R2 bucket name.");
  }
  const url = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucket}`);
  const response = await fetchImpl(url, {
    method: "HEAD",
    headers: signR2Request({ method: "HEAD", url, accessKeyId, secretAccessKey }),
  });
  if (!response.ok) {
    const error = new Error(`Cloudflare R2 connection check failed (HTTP ${response.status}).`);
    error.code = "STORAGE_PROVIDER_REQUEST_FAILED";
    error.statusCode = response.status === 401 || response.status === 403 ? 502 : 503;
    throw error;
  }
  return {
    providerKey: "cloudflare-r2",
    connected: true,
    bucket,
    quotaBytes: null,
    usedBytes: null,
    usageSource: null,
    quotaNote: "R2 bucket quota and account usage are not inferred from a successful S3 HeadBucket request.",
  };
}

export async function testStorageProviderConnection(providerKey, options = {}) {
  if (!PROVIDERS.has(providerKey)) {
    const error = new Error("Unsupported storage provider.");
    error.code = "STORAGE_PROVIDER_UNSUPPORTED";
    error.statusCode = 400;
    throw error;
  }
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") throw new Error("Fetch API is unavailable in this Node.js runtime.");

  if (providerKey === "onedrive") return testOneDrive(env, fetchImpl);
  if (providerKey === "dropbox") return testDropbox(env, fetchImpl);
  return testCloudflareR2(env, fetchImpl);
}

export const STORAGE_PROVIDER_KEYS = Object.freeze([...PROVIDERS]);
