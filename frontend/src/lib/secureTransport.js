import { API_BASE_URL } from '../config/api.js';

const SESSION_PATH = '/crypto/session';
const SESSION_HEADER = 'x-crypto-session-id';
const ENCRYPTION_CONTEXT = String(import.meta.env?.VITE_ENCRYPTION_KEY ?? 'universal-ai-assistant:transport:v1').trim();
if (!ENCRYPTION_CONTEXT || new TextEncoder().encode(ENCRYPTION_CONTEXT).byteLength > 256) {
  throw new Error('VITE_ENCRYPTION_KEY must be a non-empty public context up to 256 UTF-8 bytes.');
}
const HKDF_INFO = new TextEncoder().encode(ENCRYPTION_CONTEXT);
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const MAX_ENCRYPTED_JSON_BYTES = 1024 * 1024;
const SESSION_REQUIRED_CODE = 'CRYPTO_SESSION_REQUIRED';
let activeSession = null;
let sessionPromise = null;
const FRONTEND_ENCRYPTION_ENABLED = (() => {
  const value = String(import.meta.env?.VITE_ENCRYPTION_ENABLED ?? 'false').trim().toLowerCase();
  if (value === 'true') return true;
  if (value === 'false' || value === '') return false;
  throw new Error('VITE_ENCRYPTION_ENABLED must be either true or false.');
})();

function encodeBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error('Invalid encrypted API payload encoding.');
  }
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function isEncryptionEnabled() {
  return FRONTEND_ENCRYPTION_ENABLED;
}

async function createSession() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'],
  );
  const clientPublicKey = encodeBase64Url(
    new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey)),
  );
  const response = await fetch(API_BASE_URL + SESSION_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientPublicKey }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || !result?.data?.sessionId ||
      !result?.data?.serverPublicKey || !result?.data?.salt) {
    const error = new Error(result?.message || 'Unable to establish an encrypted API session.');
    error.status = response.status;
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
      expiresAt: Math.min(serverExpiry, Date.now() + 4 * 60 * 1000),
    };
  } finally {
    new Uint8Array(sharedSecret).fill(0);
  }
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
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new Error('Request payload must be JSON serializable.');
  const plaintext = encoder.encode(serialized);
  if (plaintext.byteLength > MAX_ENCRYPTED_JSON_BYTES) {
    throw new Error('Encrypted API payload exceeds the 1 MB limit.');
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 }, key, plaintext,
  ));
  return {
    version: 1,
    iv: encodeBase64Url(iv),
    ciphertext: encodeBase64Url(encrypted.slice(0, -16)),
    tag: encodeBase64Url(encrypted.slice(-16)),
  };
}

async function decryptPayload(payload, key) {
  if (!payload || payload.version !== 1 || typeof payload.iv !== 'string' ||
      typeof payload.ciphertext !== 'string' || typeof payload.tag !== 'string') {
    throw new Error('Encrypted API response has an unsupported format.');
  }
  const iv = decodeBase64Url(payload.iv);
  const ciphertext = decodeBase64Url(payload.ciphertext);
  const tag = decodeBase64Url(payload.tag);
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length > MAX_ENCRYPTED_JSON_BYTES) {
    throw new Error('Encrypted API response has an invalid size.');
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: 128 }, key,
    new Uint8Array([...ciphertext, ...tag]),
  );
  return JSON.parse(decoder.decode(plaintext));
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
    ...(options.signal ? { signal: options.signal } : {}),
  });
  const contentType = response.headers.get('content-type') || '';
  let result = null;
  if (contentType.includes('application/json')) {
    result = await response.json().catch(() => null);
    if (session && result?.version === 1) {
      result = await decryptPayload(result, session.key);
    } else if (session && result?.code !== SESSION_REQUIRED_CODE) {
      throw new Error('The server returned an unencrypted API response while encryption is enabled.');
    }
  } else if (session) {
    throw new Error('The server returned a non-JSON response while encryption is enabled.');
  }
  return { response, result };
}

export async function secureApiRequest(endpoint, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const token = options.token || sessionStorage.getItem('accessToken');
  let session = await getSession();

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { response, result } = await sendRequest(endpoint, options, method, token, session);
    if (session && result?.code === SESSION_REQUIRED_CODE && attempt === 0) {
      activeSession = null;
      sessionPromise = null;
      session = await getSession();
      continue;
    }
    if (!response.ok) {
      const error = new Error(result?.message || 'Request failed (' + response.status + ').');
      error.status = response.status;
      error.data = result;
      throw error;
    }
    return result;
  }
  throw new Error('Unable to renew the encrypted API session.');
}

export function resetSecureTransportSession() {
  activeSession = null;
  sessionPromise = null;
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
