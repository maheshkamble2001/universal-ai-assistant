import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from "node:crypto";

const ENCRYPTED_PAYLOAD_VERSION = 1;
const DEFAULT_ENCRYPTION_CONTEXT = "universal-ai-assistant:transport:v1";
const MAX_ENCRYPTED_JSON_BYTES = 1024 * 1024;
const CRYPTO_SESSION_HEADER = "x-crypto-session-id";

function normalizeBaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("A SQLite sync API base URL is required.");
  }
  const url = new URL(value);
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !localHttp) {
    throw new TypeError("SQLite sync transport requires HTTPS (HTTP is allowed only for localhost development).");
  }
  return url.toString().replace(/\/$/, "");
}

function encodeBase64Url(value) {
  return Buffer.from(value).toString("base64url");
}

function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Invalid encrypted payload encoding.");
  }
  const decoded = Buffer.from(value, "base64url");
  if (decoded.toString("base64url") !== value) throw new Error("Invalid encrypted payload encoding.");
  return decoded;
}

function encryptJson(data, key) {
  const plaintext = Buffer.from(JSON.stringify(data), "utf8");
  if (plaintext.length > MAX_ENCRYPTED_JSON_BYTES) throw new Error("SQLite sync payload exceeds 1 MB.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    version: ENCRYPTED_PAYLOAD_VERSION,
    iv: encodeBase64Url(iv),
    ciphertext: encodeBase64Url(ciphertext),
    tag: encodeBase64Url(cipher.getAuthTag()),
  };
}

function decryptJson(payload, key) {
  if (!payload || payload.version !== ENCRYPTED_PAYLOAD_VERSION) throw new Error("Invalid encrypted server response.");
  const iv = decodeBase64Url(payload.iv);
  const ciphertext = decodeBase64Url(payload.ciphertext);
  const tag = decodeBase64Url(payload.tag);
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length > MAX_ENCRYPTED_JSON_BYTES) {
    throw new Error("Invalid encrypted server response size.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  if (plaintext.length > MAX_ENCRYPTED_JSON_BYTES) throw new Error("Decrypted response exceeds 1 MB.");
  return JSON.parse(plaintext.toString("utf8"));
}

function deriveClientSession(clientPrivateKey, serverPublicKey, salt, encryptionContext) {
  const serverKey = Buffer.from(serverPublicKey, "base64url");
  if (serverKey.toString("base64url") !== serverPublicKey) throw new Error("Invalid server public key encoding.");
  const sharedSecret = diffieHellman({
    privateKey: clientPrivateKey,
    publicKey: createPublicKey({ key: serverKey, format: "der", type: "spki" }),
  });
  try {
    return Buffer.from(hkdfSync(
      "sha256",
      sharedSecret,
      decodeBase64Url(salt),
      Buffer.from(encryptionContext, "utf8"),
      32,
    ));
  } finally {
    sharedSecret.fill(0);
  }
}


async function readJson(response) {
  try { return await response.json(); } catch { return null; }
}

export function createSqliteSyncHttpTransport({
  apiBaseUrl,
  getAccessToken,
  deviceName = null,
  encryptionContext = DEFAULT_ENCRYPTION_CONTEXT,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
} = {}) {
  const baseUrl = normalizeBaseUrl(apiBaseUrl);
  if (typeof getAccessToken !== "function") throw new TypeError("getAccessToken must be a function.");
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible implementation is required.");
  if (typeof encryptionContext !== "string" || !encryptionContext.trim() || Buffer.byteLength(encryptionContext, "utf8") > 256) {
    throw new TypeError("A valid transport encryption context is required.");
  }

  let session = null;
  let registeredDeviceId = null;

  async function createEncryptedSession() {
    const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const clientPublicKey = encodeBase64Url(pair.publicKey.export({ format: "der", type: "spki" }));
    const response = await fetchImpl(`${baseUrl}/crypto/session`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ clientPublicKey }),
    });
    const result = await readJson(response);
    if (!response.ok || result?.success !== true || !result.data?.sessionId) {
      throw new Error(result?.message || `Unable to create encrypted session (HTTP ${response.status}).`);
    }
    const key = deriveClientSession(
      pair.privateKey,
      result.data.serverPublicKey,
      result.data.salt,
      encryptionContext,
    );
    return { id: result.data.sessionId, key, expiresAt: Number(result.data.expiresAt) };
  }

  async function getSession() {
    if (session && Number.isFinite(session.expiresAt) && session.expiresAt > now() + 10000) return session;
    if (session?.key) session.key.fill(0);
    session = await createEncryptedSession();
    return session;
  }

  async function post(path, token, payload) {
    const activeSession = await getSession();
    const encryptedPayload = encryptJson(payload, activeSession.key);
    const response = await fetchImpl(`${baseUrl}/sqlite-sync${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json",
        [CRYPTO_SESSION_HEADER]: activeSession.id,
      },
      body: JSON.stringify(encryptedPayload),
    });
    const responsePayload = await readJson(response);
    let body;
    if (responsePayload?.version === ENCRYPTED_PAYLOAD_VERSION) {
      try { body = decryptJson(responsePayload, activeSession.key); }
      catch { throw new Error("Unable to decrypt SQLite sync API response."); }
    } else if (!response.ok) {
      if (response.status === 401 || response.status === 400) {
        session?.key?.fill(0);
        session = null;
      }
      throw new Error(responsePayload?.message || `SQLite sync request failed with HTTP ${response.status}.`);
    } else {
      throw new Error("SQLite sync API returned an invalid encrypted response.");
    }
    if (!response.ok || body?.success !== true) {
      const error = new Error(body?.message || `SQLite sync request failed with HTTP ${response.status}.`);
      error.code = body?.code || "SQLITE_SYNC_HTTP_FAILED";
      error.statusCode = response.status;
      throw error;
    }
    return body.data || {};
  }

  async function sendBatch({ userId, deviceId, events } = {}) {
    if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) {
      throw Object.assign(new Error("An owner userId is required for SQLite synchronization."), {
        code: "SQLITE_SYNC_OWNER_REQUIRED",
      });
    }
    if (typeof deviceId !== "string" || !deviceId.trim()) throw new TypeError("A deviceId is required for SQLite synchronization.");
    if (!Array.isArray(events) || events.length < 1 || events.length > 100) {
      throw new TypeError("A sync batch must contain between 1 and 100 events.");
    }
    // Token providers may resolve a session for this exact queued owner. They
    // must never silently substitute another account's token.
    const token = await getAccessToken({ userId: Number(userId) });
    if (typeof token !== "string" || !token.trim()) {
      throw Object.assign(new Error("An authenticated access token is required for SQLite synchronization."), {
        code: "SQLITE_SYNC_AUTH_REQUIRED",
      });
    }
    if (registeredDeviceId !== deviceId) {
      await post("/devices/register", token, { deviceId, deviceName });
      registeredDeviceId = deviceId;
    }
    const data = await post("/events/batch", token, { deviceId, events });
    return {
      acceptedEventIds: Array.isArray(data.acceptedEventIds) ? data.acceptedEventIds : [],
      conflicts: Array.isArray(data.conflicts) ? data.conflicts : [],
    };
  }


  async function pullEvents({ userId, deviceId, cursor = "0", limit = 50 } = {}) {
    if (!Number.isSafeInteger(Number(userId)) || Number(userId) <= 0) {
      throw Object.assign(new Error("An owner userId is required for SQLite synchronization."), {
        code: "SQLITE_SYNC_OWNER_REQUIRED",
      });
    }
    if (typeof deviceId !== "string" || !deviceId.trim()) throw new TypeError("A deviceId is required for SQLite synchronization.");
    const token = await getAccessToken({ userId: Number(userId) });
    if (typeof token !== "string" || !token.trim()) {
      throw Object.assign(new Error("An authenticated access token is required for SQLite synchronization."), {
        code: "SQLITE_SYNC_AUTH_REQUIRED",
      });
    }
    if (registeredDeviceId !== deviceId) {
      await post("/devices/register", token, { deviceId, deviceName });
      registeredDeviceId = deviceId;
    }
    const data = await post("/events/pull", token, { deviceId, cursor: String(cursor), limit });
    return {
      events: Array.isArray(data.events) ? data.events : [],
      nextCursor: typeof data.nextCursor === "string" ? data.nextCursor : String(cursor),
      hasMore: data.hasMore === true,
    };
  }

  return Object.freeze({
    sendBatch,
    pullEvents,
    close() {
      session?.key?.fill(0);
      session = null;
      registeredDeviceId = null;
    },
  });
}
