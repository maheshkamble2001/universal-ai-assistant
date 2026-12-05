import { API_BASE_URL } from "../config/api.js";

const SESSION_PATH = "/crypto/session";
const SESSION_HEADER = "x-crypto-session-id";
const HKDF_INFO = new TextEncoder().encode("universal-ai-assistant:v1");
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let activeSession = null;
let sessionPromise = null;
let encryptionEnabledPromise = null;

function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function isEncryptionEnabled() {
  if (!encryptionEnabledPromise) {
    encryptionEnabledPromise = fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      headers: { Accept: "application/json" },
    }).then(async (response) => {
      const result = await response.json().catch(() => null);
      if (!response.ok || !result || typeof result.encryptionEnabled !== "boolean") {
        // The legacy backend has no centralized transport capability flag.
        if (response.ok && result?.success === true) return false;
        throw new Error(result?.message || "Unable to determine API encryption capability.");
      }
      return result.encryptionEnabled;
    });
  }
  return encryptionEnabledPromise;
}

async function createSession() {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const clientPublicKey = encodeBase64Url(new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)));
  const response = await fetch(`${API_BASE_URL}${SESSION_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientPublicKey }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || !result?.data?.sessionId || !result?.data?.serverPublicKey || !result?.data?.salt) {
    const error = new Error(result?.message || "Unable to establish an encrypted API session.");
    error.status = response.status;
    throw error;
  }
  const serverPublicKey = await crypto.subtle.importKey("spki", decodeBase64Url(result.data.serverPublicKey), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedSecret = await crypto.subtle.deriveBits({ name: "ECDH", public: serverPublicKey }, pair.privateKey, 256);
  const hkdfKey = await crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: decodeBase64Url(result.data.salt), info: HKDF_INFO },
    hkdfKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
  return { id: result.data.sessionId, key, expiresAt: Date.now() + 4 * 60 * 1000 };
}

async function getSession() {
  if (!(await isEncryptionEnabled())) return null;
  if (activeSession && activeSession.expiresAt > Date.now()) return activeSession;
  if (!sessionPromise) {
    sessionPromise = createSession().then((session) => {
      activeSession = session;
      return session;
    }).finally(() => { sessionPromise = null; });
  }
  return sessionPromise;
}

async function encryptPayload(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, tagLength: 128 }, key, encoder.encode(JSON.stringify(value)),
  ));
  return {
    version: 1,
    iv: encodeBase64Url(iv),
    ciphertext: encodeBase64Url(encrypted.slice(0, -16)),
    tag: encodeBase64Url(encrypted.slice(-16)),
  };
}

async function decryptPayload(payload, key) {
  if (!payload || payload.version !== 1 || typeof payload.iv !== "string" || typeof payload.ciphertext !== "string" || typeof payload.tag !== "string") {
    throw new Error("Encrypted API response has an unsupported format.");
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decodeBase64Url(payload.iv), tagLength: 128 },
    key,
    new Uint8Array([...decodeBase64Url(payload.ciphertext), ...decodeBase64Url(payload.tag)]),
  );
  return JSON.parse(decoder.decode(plaintext));
}

async function buildRequestUrl(endpoint, session, method) {
  const url = new URL(`${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`);
  if (session && ["GET", "HEAD"].includes(method)) {
    const query = Object.fromEntries(url.searchParams.entries());
    url.search = "";
    if (Object.keys(query).length) url.searchParams.set("reqData", JSON.stringify(await encryptPayload(query, session.key)));
  }
  return url.toString();
}

export async function secureApiRequest(endpoint, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const session = await getSession();
  const token = options.token || sessionStorage.getItem("accessToken");
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let body;
  if (!["GET", "HEAD"].includes(method) && session) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(await encryptPayload(options.body === undefined ? {} : options.body, session.key));
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  if (session) headers[SESSION_HEADER] = session.id;

  const response = await fetch(await buildRequestUrl(endpoint, session, method), {
    method, headers,
    ...(body !== undefined ? { body } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  const contentType = response.headers.get("content-type") || "";
  let result = null;
  if (contentType.includes("application/json")) {
    result = await response.json().catch(() => null);
    if (session && result?.version === 1) result = await decryptPayload(result, session.key);
  }
  if (!response.ok) {
    const error = new Error(result?.message || `Request failed (${response.status}).`);
    error.status = response.status;
    error.data = result;
    throw error;
  }
  return result;
}

export function resetSecureTransportSession() {
  activeSession = null;
  sessionPromise = null;
}
