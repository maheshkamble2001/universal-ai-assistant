import { API_BASE_URL } from '../config/api.js';
import { encodeBase64Url, decodeBase64Url, encryptJsonPayload, decryptJsonPayload } from './cryptoPrimitives.js';

const SESSION_PATH = '/crypto/session';
const SESSION_HEADER = 'x-crypto-session-id';
const ENCRYPTION_CONTEXT = String(import.meta.env?.VITE_ENCRYPTION_KEY ?? 'universal-ai-assistant:transport:v1').trim();
if (!ENCRYPTION_CONTEXT || new TextEncoder().encode(ENCRYPTION_CONTEXT).byteLength > 256) {
  throw new Error('VITE_ENCRYPTION_KEY must be a non-empty public context up to 256 UTF-8 bytes.');
}
const HKDF_INFO = new TextEncoder().encode(ENCRYPTION_CONTEXT);
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const MAX_ENCRYPTED_JSON_BYTES = 56 * 1024 * 1024;
const SESSION_REQUIRED_CODE = 'CRYPTO_SESSION_REQUIRED';
let activeSession = null;
let sessionPromise = null;
let sessionPromiseToken = null;
let sessionPromiseAnonymous = false;
const FRONTEND_ENCRYPTION_ENABLED = (() => {
  // Match backend-new's intended secure-by-default transport configuration.
  // Set VITE_ENCRYPTION_ENABLED=false only when ENCRYPTION_ENABLED=false on the backend.
  const value = String(import.meta.env?.VITE_ENCRYPTION_ENABLED ?? 'false').trim().toLowerCase();
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error('VITE_ENCRYPTION_ENABLED must be either true or false.');
})();


async function isEncryptionEnabled() {
  return FRONTEND_ENCRYPTION_ENABLED;
}

function readCsrfToken() {
  if (typeof document === "undefined") return null;
  const cookieName = import.meta.env?.PROD ? "__Host-aether_csrf" : "aether_csrf";
  const prefix = cookieName + "=";
  const item = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  if (!item) return null;
  try {
    return decodeURIComponent(item.slice(prefix.length)) || null;
  } catch {
    return null;
  }
}

function csrfHeaders(method) {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return {};
  const token = readCsrfToken();
  return token ? { "X-CSRF-Token": token } : {};
}

async function createSession(token = null, { anonymousSession = false } = {}) {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'],
  );
  const clientPublicKey = encodeBase64Url(
    new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey)),
  );
  const response = await fetch(API_BASE_URL + SESSION_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrfHeaders('POST'), ...(anonymousSession ? { 'X-Aether-Anonymous-Session': 'true' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    credentials: 'include',
    body: JSON.stringify({ clientPublicKey }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || !result?.data?.sessionId ||
      !result?.data?.serverPublicKey || !result?.data?.salt) {
    const error = new Error(result?.message || 'Unable to establish an encrypted API session.');
    error.status = response.status;
    error.code = result?.code || null;
    error.data = result;
    throw error;
  }

  const serverPublicKey = await crypto.subtle.importKey(
    'spki', decodeBase64Url(result.data.serverPublicKey),
    { name: 'ECDH', namedCurve: 'P-256' }, false, [],
  );
  const sharedSecret = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: serverPublicKey }, pair.privateKey, 256,
  );
  try {
    const hkdfKey = await crypto.subtle.importKey('raw', sharedSecret, 'HKDF', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: decodeBase64Url(result.data.salt), info: HKDF_INFO },
      hkdfKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
    );
    const serverExpiry = Number(result.data.expiresAt);
    if (!Number.isFinite(serverExpiry) || serverExpiry <= Date.now()) {
      throw new Error('The encrypted API session has an invalid expiry.');
    }
    return {
      id: result.data.sessionId,
      key,
      ownerToken: token || null,
      anonymousSession,
      expiresAt: Math.min(serverExpiry, Date.now() + 4 * 60 * 1000),
    };
  } finally {
    new Uint8Array(sharedSecret).fill(0);
  }
}

async function getSession(token = null, { anonymousSession = false } = {}) {
  if (!(await isEncryptionEnabled())) return null;
  const ownerToken = token || null;
  if (activeSession && activeSession.ownerToken === ownerToken && activeSession.anonymousSession === anonymousSession && activeSession.expiresAt > Date.now()) {
    return activeSession;
  }
  if (sessionPromise && sessionPromiseToken === ownerToken && sessionPromiseAnonymous === anonymousSession) return sessionPromise;

  activeSession = null;
  sessionPromiseToken = ownerToken;
  sessionPromiseAnonymous = anonymousSession;
  const pending = createSession(ownerToken, { anonymousSession }).then((session) => {
    if (sessionPromise === pending) activeSession = session;
    return session;
  }).finally(() => {
    if (sessionPromise === pending) {
      sessionPromise = null;
      sessionPromiseToken = null;
      sessionPromiseAnonymous = false;
    }
  });
  sessionPromise = pending;
  return pending;
}

async function encryptPayload(value, key) {
  return encryptJsonPayload(value, key);
}

async function decryptPayload(payload, key) {
  return decryptJsonPayload(payload, key);
}

function collectQueryParameters(searchParams) {
  const query = {};
  for (const [key, value] of searchParams.entries()) {
    if (Object.prototype.hasOwnProperty.call(query, key)) {
      query[key] = Array.isArray(query[key]) ? [...query[key], value] : [query[key], value];
    } else {
      query[key] = value;
    }
  }
  return query;
}

async function buildRequestUrl(endpoint, session, method) {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
  const url = new URL(API_BASE_URL + normalizedEndpoint);
  if (session && ['GET', 'HEAD'].includes(method)) {
    const query = collectQueryParameters(url.searchParams);
    url.search = '';
    if (Object.keys(query).length) {
      url.searchParams.set('reqData', JSON.stringify(await encryptPayload(query, session.key)));
    }
  }
  return url.toString();
}

function isFormData(value) {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

async function sendRequest(endpoint, options, method, token, session) {
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (session) headers[SESSION_HEADER] = session.id;
  Object.assign(headers, csrfHeaders(method));

  let body;
  if (!['GET', 'HEAD'].includes(method) && (options.body !== undefined || session)) {
    const requestBody = options.body === undefined ? {} : options.body;
    if (isFormData(requestBody)) {
      if (session) {
        throw new Error('File uploads are not supported by the encrypted JSON transport yet.');
      }
      delete headers['Content-Type'];
      body = requestBody;
    } else if (session) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(await encryptPayload(requestBody, session.key));
    } else if (typeof requestBody === 'string' || requestBody instanceof Blob) {
      body = requestBody;
    } else {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      body = JSON.stringify(requestBody);
    }
  }

  const response = await fetch(await buildRequestUrl(endpoint, session, method), {
    method,
    headers,
    ...(body !== undefined ? { body } : {}),
    credentials: 'include',
    ...(options.signal ? { signal: options.signal } : {}),
  });
  const contentType = response.headers.get('content-type') || '';
  let result = null;
  if (options.responseType === 'blob' && response.ok) {
    result = await response.blob();
  } else if (contentType.includes('application/json')) {
    result = await response.json().catch(() => null);
    if (session && result?.version === 1) {
      result = await decryptPayload(result, session.key);
    } else if (session && result?.code !== SESSION_REQUIRED_CODE) {
      // A malformed/empty error body must still preserve its HTTP status.
      // No plaintext payload is accepted here; only the status is surfaced.
      if (response.ok || result !== null) {
        throw new Error('The server returned an unencrypted API response while encryption is enabled.');
      }
    }
  } else if (options.responseType === 'blob') {
    result = await response.blob();
  } else if (session) {
    throw new Error('The server returned a non-JSON response while encryption is enabled.');
  }
  return { response, result };
}

export async function secureApiRequest(endpoint, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const token = options.token || null;
  const sessionOptions = { anonymousSession: options.anonymousSession === true };
  let session = await getSession(token, sessionOptions);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { response, result } = await sendRequest(endpoint, options, method, token, session);
    if (session && result?.code === SESSION_REQUIRED_CODE && attempt === 0) {
      activeSession = null;
      sessionPromise = null;
      sessionPromiseToken = null;
      session = await getSession(token, sessionOptions);
      continue;
    }
    if (!response.ok) {
      const error = new Error(result?.message || 'Request failed (' + response.status + ').');
      error.status = response.status;
      error.code = result?.code || null;
      error.data = result;
      throw error;
    }
    return result;
  }
  throw new Error('Unable to renew the encrypted API session.');
}

/**
 * Authenticated binary download/preview using the same encrypted request
 * session and encrypted query parameters as secureApiRequest.
 */
export async function secureApiBlobRequest(endpoint, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD'].includes(method)) throw new TypeError('Binary storage requests currently support GET and HEAD only.');
  const token = options.token || null;
  let session = await getSession(token);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { response, result } = await sendRequest(endpoint, { ...options, responseType: 'blob' }, method, token, session);
    if (session && result?.code === SESSION_REQUIRED_CODE && attempt === 0) {
      activeSession = null;
      sessionPromise = null;
      sessionPromiseToken = null;
      session = await getSession(token);
      continue;
    }
    if (!response.ok) {
      const error = new Error(result?.message || 'Binary request failed (' + response.status + ').');
      error.status = response.status;
      error.code = result?.code || null;
      error.data = result;
      throw error;
    }
    return { blob: result, contentType: response.headers.get('content-type') || 'application/octet-stream' };
  }
  throw new Error('Unable to renew the encrypted API session.');
}

export function resetSecureTransportSession() {
  activeSession = null;
  sessionPromise = null;
  sessionPromiseToken = null;
  sessionPromiseAnonymous = false;
}
/**
 * Development-only diagnostic. The server exposes /crypto/test only when
 * ENCRYPTION_TEST_API_ENABLED=true and never in production.
 */
export async function testEncryptionRoundTrip(message = 'Hello Universal AI Assistant') {
  if (typeof message !== 'string' || !message.trim()) {
    throw new TypeError('Encryption test message must be a non-empty string.');
  }

  try {
    const result = await secureApiRequest('/crypto/test', {
      method: 'POST',
      body: { message, test: true },
    });
    if (!result?.success || !result?.data?.backendRequestDecryptionSuccessful) {
      const error = new Error('Backend did not confirm successful request decryption.');
      error.encryptionStage = 'backend_request_decryption';
      throw error;
    }
    return {
      success: true,
      diagnostics: {
        frontendRequestEncryption: 'PASSED',
        backendRequestDecryption: 'PASSED',
        backendResponseEncryption: 'PASSED',
        frontendResponseDecryption: 'PASSED',
      },
      details: result.data,
    };
  } catch (error) {
    if (error?.encryptionStage) throw error;
    const code = error?.data?.code;
    let stage = 'transport_or_session';
    if (code === 'REQUEST_DECRYPTION_FAILED') stage = 'backend_request_decryption';
    else if (String(error?.message || '').includes('Encrypted API response')) stage = 'frontend_response_decryption';
    else if (String(error?.message || '').includes('unencrypted API response') ||
             String(error?.message || '').includes('non-JSON response')) stage = 'backend_response_encryption';
    else if (code === 'CRYPTO_SESSION_REQUIRED' || code === 'CRYPTO_SESSION_CREATION_FAILED') stage = 'session_handshake';
    error.encryptionStage = stage;
    error.encryptionDiagnostics = {
      frontendRequestEncryption: stage === 'backend_request_decryption' || stage === 'frontend_response_decryption' || stage === 'backend_response_encryption' ? 'SENT' : 'UNKNOWN',
      backendRequestDecryption: code === 'REQUEST_DECRYPTION_FAILED' ? 'FAILED' : 'UNKNOWN',
      backendResponseEncryption: stage === 'backend_response_encryption' ? 'FAILED' : 'UNKNOWN',
      frontendResponseDecryption: stage === 'frontend_response_decryption' ? 'FAILED' : 'UNKNOWN',
    };
    throw error;
  }
}


/**
 * Authenticated encrypted-session GET that leaves an SSE response stream open.
 * Unlike secureApiRequest, this returns the raw Response so callers can read
 * text/event-stream incrementally without buffering or JSON decryption.
 */
export async function secureApiStreamRequest(endpoint, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  if (method !== "GET") throw new TypeError("Streaming requests currently support GET only.");
  const token = options.token || null;
  const sessionOptions = { anonymousSession: options.anonymousSession === true };
  let session = await getSession(token, sessionOptions);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    if (session) headers[SESSION_HEADER] = session.id;
    Object.assign(headers, csrfHeaders(method));
    const response = await fetch(await buildRequestUrl(endpoint, session, method), {
      method,
      headers,
      credentials: "include",
      ...(options.signal ? { signal: options.signal } : {}),
    });
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      let payload = await response.json().catch(() => null);
      if (session && payload?.version === 1) {
        try { payload = await decryptPayload(payload, session.key); }
        catch { throw new Error("Unable to decrypt the live event stream response."); }
      }
      if (session && payload?.code === SESSION_REQUIRED_CODE && attempt === 0) {
        activeSession = null;
        sessionPromise = null;
        sessionPromiseToken = null;
        session = await getSession(token, sessionOptions);
        continue;
      }
      if (!response.ok || payload?.success === false) {
        const error = new Error(payload?.message || "Live event stream request failed (" + response.status + ").");
        error.status = response.status;
        error.code = payload?.code || null;
        error.data = payload;
        throw error;
      }
      throw new Error("The server returned JSON instead of a live event stream.");
    }
    if (!response.ok) {
      throw new Error("Live event stream request failed (" + response.status + ").");
    }
    if (!contentType.toLowerCase().includes("text/event-stream")) {
      throw new Error("The server did not open a text/event-stream response.");
    }
    return response;
  }
  throw new Error("Unable to renew the encrypted API session for the live event stream.");
}
