import test from "node:test";
import assert from "node:assert/strict";
import { createEcdhSessionMaterial, encryptJson, decryptJson } from "../modules/transport-encryption/infrastructure/cryptoPrimitives.js";
import { createSqliteSyncHttpTransport } from "./createSqliteSyncHttpTransport.js";

const ENCRYPTION_CONTEXT = "universal-ai-assistant:transport:v1";

function createEncryptedServerFetch({ onRequest = () => ({}) } = {}) {
  const requests = [];
  const sessions = new Map();
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith("/crypto/session")) {
      const { clientPublicKey } = JSON.parse(options.body);
      const material = createEcdhSessionMaterial(clientPublicKey, {
        info: Buffer.from(ENCRYPTION_CONTEXT, "utf8"),
      });
      const sessionId = `session-${sessions.size + 1}`;
      sessions.set(sessionId, Buffer.from(material.sessionKey));
      material.sessionKey.fill(0);
      return {
        ok: true,
        status: 201,
        async json() {
          return { success: true, data: {
            sessionId,
            serverPublicKey: material.serverPublicKey,
            salt: material.salt,
            expiresAt: Date.now() + 300000,
          } };
        },
      };
    }

    const sessionId = options.headers["x-crypto-session-id"];
    const key = sessions.get(sessionId);
    assert.ok(key, "request must reference a valid crypto session");
    const requestPayload = JSON.parse(options.body);
    const requestBody = decryptJson(requestPayload, key);
    const responseBody = onRequest(url, requestBody, options);
    return {
      ok: true,
      status: 200,
      async json() {
        return encryptJson({ success: true, data: responseBody }, key);
      },
    };
  };
  return { fetchImpl, requests };
}

test("registers a device and sends encrypted events with bearer and crypto-session authentication", async () => {
  const { fetchImpl, requests } = createEncryptedServerFetch({
    onRequest(url, body, options) {
      assert.equal(options.headers.authorization, "Bearer access-token");
      if (url.endsWith("/devices/register")) {
        assert.equal(body.deviceName, "Development laptop");
        return { deviceId: "device-1", status: "ACTIVE" };
      }
      assert.equal(body.events[0].operation, "UPSERT");
      return { acceptedEventIds: ["event-1"], conflicts: [] };
    },
  });
  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl: "https://api.example.test/api",
    getAccessToken: async () => "access-token",
    deviceName: "Development laptop",
    encryptionContext: ENCRYPTION_CONTEXT,
    fetchImpl,
  });

  const result = await transport.sendBatch({
    userId: 7,
    deviceId: "device-1",
    events: [{
      eventId: "event-1", sourceDatabase: "neon", tableName: "users",
      operation: "UPSERT", primaryKey: { id: 1 }, record: { id: 1 }, createdAt: "2026-12-12T00:00:00.000Z",
    }],
  });

  assert.equal(requests.length, 3);
  assert.equal(requests[0].url, "https://api.example.test/api/crypto/session");
  assert.equal(requests[1].url, "https://api.example.test/api/sqlite-sync/devices/register");
  assert.equal(requests[2].url, "https://api.example.test/api/sqlite-sync/events/batch");
  assert.ok(requests[1].options.headers["x-crypto-session-id"]);
  assert.deepEqual(result, { acceptedEventIds: ["event-1"], conflicts: [] });
  transport.close();
});

test("reuses an unexpired crypto session and does not re-register the same device", async () => {
  const { fetchImpl, requests } = createEncryptedServerFetch({
    onRequest(url) {
      return url.endsWith("/events/batch")
        ? { acceptedEventIds: ["e"], conflicts: [] }
        : { deviceId: "device-1", status: "ACTIVE" };
    },
  });
  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl: "https://api.example.test/api",
    getAccessToken: async () => "token",
    encryptionContext: ENCRYPTION_CONTEXT,
    fetchImpl,
  });
  const payload = { userId: 7, deviceId: "device-1", events: [{ eventId: "e" }] };
  await transport.sendBatch(payload);
  await transport.sendBatch(payload);
  assert.equal(requests.filter((item) => item.url.endsWith("/crypto/session")).length, 1);
  assert.equal(requests.filter((item) => item.url.endsWith("/devices/register")).length, 1);
  transport.close();
});

test("rejects non-HTTPS remote endpoints", () => {
  assert.throws(() => createSqliteSyncHttpTransport({
    apiBaseUrl: "http://api.example.test/api",
    getAccessToken: async () => "token",
    fetchImpl: async () => ({}),
  }), /requires HTTPS/);
});

test("requires the configured transport encryption context to match the server context", async () => {
  const { fetchImpl } = createEncryptedServerFetch();
  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl: "https://api.example.test/api",
    getAccessToken: async () => "token",
    encryptionContext: "wrong-context",
    fetchImpl,
  });
  await assert.rejects(
    transport.sendBatch({ userId: 7, deviceId: "device-1", events: [{ eventId: "e" }] }),
    /decrypt|Invalid encrypted|unable to authenticate|unsupported state/i,
  );
  transport.close();
});


test("pulls encrypted sync pages using the authenticated owner's registered device", async () => {
  const { fetchImpl, requests } = createEncryptedServerFetch({
    onRequest(url, body, options) {
      assert.equal(options.headers.authorization, "Bearer access-token");
      if (url.endsWith("/devices/register")) return { deviceId: body.deviceId, status: "ACTIVE" };
      assert.equal(url.endsWith("/events/pull"), true);
      assert.deepEqual(body, { deviceId: "device-2", cursor: "12", limit: 25 });
      return {
        events: [{ cursor: "13", eventId: "event-13", record: { title: "synced" } }],
        nextCursor: "13",
        hasMore: false,
      };
    },
  });
  const transport = createSqliteSyncHttpTransport({
    apiBaseUrl: "https://api.example.test/api",
    getAccessToken: async ({ userId }) => {
      assert.equal(userId, 7);
      return "access-token";
    },
    encryptionContext: ENCRYPTION_CONTEXT,
    fetchImpl,
  });
  const result = await transport.pullEvents({ userId: 7, deviceId: "device-2", cursor: "12", limit: 25 });
  assert.equal(requests.at(-1).url, "https://api.example.test/api/sqlite-sync/events/pull");
  assert.deepEqual(result.events[0].record, { title: "synced" });
  assert.equal(result.nextCursor, "13");
  assert.equal(result.hasMore, false);
  transport.close();
});
