
const API_BASE_URL = "http://localhost:5000/api/crypto";
const HKDF_INFO = new TextEncoder().encode(
  "universal-ai-assistant:v1"
);

function toBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);

  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function createSession() {
  const clientKeyPair = await crypto.subtle.generateKey(
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    true,
    ["deriveBits"]
  );

  const clientPublicKey = await crypto.subtle.exportKey(
    "spki",
    clientKeyPair.publicKey
  );

  const response = await fetch(`${API_BASE_URL}/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      clientPublicKey: toBase64Url(clientPublicKey),
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to create crypto session.");
  }

  const { sessionId, serverPublicKey, salt, expiresAt } = result.data;

  const importedServerKey = await crypto.subtle.importKey(
    "spki",
    fromBase64Url(serverPublicKey),
    {
      name: "ECDH",
      namedCurve: "P-256",
    },
    false,
    []
  );

  const sharedSecret = await crypto.subtle.deriveBits(
    {
      name: "ECDH",
      public: importedServerKey,
    },
    clientKeyPair.privateKey,
    256
  );

  const hkdfKey = await crypto.subtle.importKey(
    "raw",
    sharedSecret,
    "HKDF",
    false,
    ["deriveKey"]
  );

  const sessionKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: fromBase64Url(salt),
      info: HKDF_INFO,
    },
    hkdfKey,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt", "decrypt"]
  );

  return {
    sessionId,
    sessionKey,
    expiresAt,
  };
}

async function encryptJson(data, sessionKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(data));

  if (plaintext.byteLength > 1024 * 1024) {
    throw new Error("Message exceeds the 1 MB limit.");
  }

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: 128,
    },
    sessionKey,
    plaintext
  );

  // Web Crypto returns ciphertext followed by the 16-byte GCM tag.
  const encryptedBytes = new Uint8Array(encrypted);
  const ciphertext = encryptedBytes.slice(0, -16);
  const tag = encryptedBytes.slice(-16);

  return {
    version: 1,
    iv: toBase64Url(iv),
    ciphertext: toBase64Url(ciphertext),
    tag: toBase64Url(tag),
  };
}

async function decryptJson(payload, sessionKey) {
  if (
    !payload ||
    payload.version !== 1 ||
    typeof payload.iv !== "string" ||
    typeof payload.ciphertext !== "string" ||
    typeof payload.tag !== "string"
  ) {
    throw new Error("Invalid encrypted response.");
  }

  const iv = fromBase64Url(payload.iv);
  const ciphertext = fromBase64Url(payload.ciphertext);
  const tag = fromBase64Url(payload.tag);

  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error("Invalid encrypted response size.");
  }

  const combined = new Uint8Array(ciphertext.length + tag.length);
  combined.set(ciphertext);
  combined.set(tag, ciphertext.length);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: 128,
    },
    sessionKey,
    combined
  );

  return JSON.parse(new TextDecoder().decode(decrypted));
}

export async function testEncryptedEcho(message = "Hello from React") {
  const session = await createSession();

  const encryptedPayload = await encryptJson(
    { message, test: true },
    session.sessionKey
  );

  const response = await fetch(`${API_BASE_URL}/echo`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-crypto-session-id": session.sessionId,
    },
    body: JSON.stringify(encryptedPayload),
  });

  const encryptedResponse = await response.json();

  if (!response.ok) {
    throw new Error(
      encryptedResponse.message || "Encrypted echo request failed."
    );
  }

  return decryptJson(encryptedResponse, session.sessionKey);
}
