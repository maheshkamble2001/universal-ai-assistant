import { API_BASE_URL } from "../config/api.js";

const SESSION_PATH = "/crypto/session";
const SESSION_HEADER = "x-crypto-session-id";
const HKDF_INFO = new TextEncoder().encode("universal-ai-assistant:v1");
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let activeSession = null;
let sessionPromise = null;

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

async function createSession() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const clientPublicKey = encodeBase64Url(new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)));
  const response = await fetch(`${API_BASE_URL}${SESSION_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientPublicKey }),
  });

  if (response.status === 404) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || !result?.data?.sessionId) {
    const error = new Error(result?.message || "Unable to establish an encrypted API session.");
    error.status = response.status;
    throw error;
  }

  const serverPublicKey = await crypto.subtle.importKey(
    "spki",
    decodeBase64Url(result.data.serverPublicKey),
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedSecret = await crypto.subtle.deriveBits(
    { name: "ECDH", public: serverPublicKey },
    pair.privateKey,
    256,
  );
  const hkdfKey = await crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: decodeBase64Url(result.data.salt), info: HKDF_INFO },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

  return { id: result.data.sessionId, key, expiresAt: Date.now() + 4 * 60 * 1000 };
}

async function getSession(forceRefresh = false) {
  if (!forceRefresh && activeSession && activeSession.expiresAt > Date.now()) return activeSession;
  if (sessionPromise) return sessionPromise;
  sessionPromise = createSession()
    .then((session) => {
      activeSession = session;
      return session;
    })
    .finally(() => { sessionPromise = null; });
  return sessionPromise;
}

async function encryptPayload(value, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, tagLength: 128 },
    key,
    encoder.encode(JSON.stringify(value)),
  ));
  const tag = encrypted.slice(-16);
  const ciphertext = encrypted.slice(0, -16);
  return {
    version: 1,
    iv: encodeBase64Url(iv),
    ciphertext: encodeBase64Url(ciphertext),
    tag: encodeBase64Url(tag),
  };
}

async function decryptPayload(payload, key) {
  if (!payload || payload.version !== 1) throw new Error("Encrypted API response has an unsupported format.");
  const combined = new Uint8Array([
    ...decodeBase64Url(payload.ciphertext),
    ...decodeBase64Url(payload.tag),
  ]);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decodeBase64Url(payload.iv), tagLength: 128 },
    key,
    combined,
  );
  return JSON.parse(decoder.decode(plaintext));
}

function buildRequestUrl(endpoint, session, method) {
  const url = new URL(`${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`);
  if (session && ["GET", "HEAD"].includes(method)) {
    const query = Object.fromEntries(url.searchParams.entries());
    url.search = "";
    if (Object.keys(query).length) {
      return encryptPayload(query, session.key).then((payload) => {
        url.searchParams.set("reqData", JSON.stringify(payload));
        return url.toString();
      });
    }
  }
  return Promise.resolve(url.toString());
}

export async function secureApiRequest(endpoint, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const session = await getSession();
  const token = sessionStorage.getItem("accessToken");
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let body;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = session ? JSON.stringify(await encryptPayload(options.body, session.key)) : JSON.stringify(options.body);
  }
  if (session) headers[SESSION_HEADER] = session.id;

  const url = await buildRequestUrl(endpoint, session, method);
  const response = await fetch(url, {
    method,
    headers,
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
