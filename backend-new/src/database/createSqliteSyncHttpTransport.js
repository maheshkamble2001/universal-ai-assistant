function normalizeBaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("A SQLite sync API base URL is required.");
  }
  const url = new URL(value);
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !localHttp) {
    throw new TypeError("SQLite sync transport requires HTTPS (HTTP is allowed only for localhost development).");
  }
  return url.toString().replace(/\\/$/, "");
}

async function readResponse(response) {
  let body;
  try { body = await response.json(); }
  catch { body = null; }
  if (!response.ok || body?.success !== true) {
    const error = new Error(body?.message || `SQLite sync request failed with HTTP ${response.status}.`);
    error.code = body?.code || "SQLITE_SYNC_HTTP_FAILED";
    error.statusCode = response.status;
    throw error;
  }
  return body.data || {};
}

/**
 * HTTP adapter for createSqliteBackupSyncWorker's transport contract.
 * The worker sends normalized queue events; this adapter registers the
 * device once and forwards events using the authenticated API contract.
 */
export function createSqliteSyncHttpTransport({
  apiBaseUrl,
  getAccessToken,
  deviceName = null,
  fetchImpl = globalThis.fetch,
} = {}) {
  const baseUrl = normalizeBaseUrl(apiBaseUrl);
  if (typeof getAccessToken !== "function") throw new TypeError("getAccessToken must be a function.");
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible implementation is required.");

  let registeredDeviceId = null;

  async function post(path, token, payload) {
    const response = await fetchImpl(`${baseUrl}/sqlite-sync${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    return readResponse(response);
  }

  async function sendBatch({ deviceId, events } = {}) {
    if (typeof deviceId !== "string" || !deviceId.trim()) {
      throw new TypeError("A deviceId is required for SQLite synchronization.");
    }
    if (!Array.isArray(events) || events.length < 1 || events.length > 100) {
      throw new TypeError("A sync batch must contain between 1 and 100 events.");
    }
    const token = await getAccessToken();
    if (typeof token !== "string" || !token.trim()) {
      throw Object.assign(new Error("An authenticated access token is required for SQLite synchronization."), {
        code: "SQLITE_SYNC_AUTH_REQUIRED",
      });
    }

    if (registeredDeviceId !== deviceId) {
      await post("/devices/register", token, { deviceId, deviceName });
      registeredDeviceId = deviceId;
    }

    // UPSERT is deliberately preserved: the local journal does not distinguish
    // INSERT from UPDATE, so inventing either operation would be unsafe.
    const data = await post("/events/batch", token, { deviceId, events });
    return {
      acceptedEventIds: Array.isArray(data.acceptedEventIds) ? data.acceptedEventIds : [],
      conflicts: Array.isArray(data.conflicts) ? data.conflicts : [],
    };
  }

  return Object.freeze({ sendBatch });
}
