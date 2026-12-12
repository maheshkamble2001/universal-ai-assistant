
import { AI_API_BASE_URL, CRYPTO_API_BASE_URL } from "../../config/api.js";


const ENCRYPTION_CONTEXT = String(
  import.meta.env?.VITE_ENCRYPTION_KEY || "universal-ai-assistant:transport:v1",
).trim();

if (!ENCRYPTION_CONTEXT || new TextEncoder().encode(ENCRYPTION_CONTEXT).byteLength > 256) {
  throw new Error("VITE_ENCRYPTION_KEY must be a non-empty context string up to 256 UTF-8 bytes.");
}

const HKDF_INFO = new TextEncoder().encode(ENCRYPTION_CONTEXT);

const MAX_DATA_BYTES = 1024 * 1024;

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
  if (
    typeof value !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new Error("Invalid Base64URL encoding.");
  }

  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded =
    base64 + "=".repeat((4 - (base64.length % 4)) % 4);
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
    ["deriveBits"],
  );

  const clientPublicKey = await crypto.subtle.exportKey(
    "spki",
    clientKeyPair.publicKey,
  );

  const response = await fetch(`${CRYPTO_API_BASE_URL}/session`, {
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
    throw new Error(
      result.message || "Unable to create crypto session.",
    );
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
    [],
  );

  const sharedSecret = await crypto.subtle.deriveBits(
    {
      name: "ECDH",
      public: importedServerKey,
    },
    clientKeyPair.privateKey,
    256,
  );

  const hkdfKey = await crypto.subtle.importKey(
    "raw",
    sharedSecret,
    "HKDF",
    false,
    ["deriveKey"],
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
    ["encrypt", "decrypt"],
  );

  return {
    sessionId,
    sessionKey,
    expiresAt,
  };
}

async function encryptJson(data, sessionKey) {
  const plaintext = new TextEncoder().encode(JSON.stringify(data));

  if (plaintext.byteLength > MAX_DATA_BYTES) {
    throw new Error("Message exceeds the 1 MB limit.");
  }

  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: 128,
    },
    sessionKey,
    plaintext,
  );

  // Web Crypto appends the 16-byte GCM tag to ciphertext.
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

  if (
    iv.length !== 12 ||
    tag.length !== 16 ||
    ciphertext.length > MAX_DATA_BYTES
  ) {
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
    combined,
  );

  return JSON.parse(new TextDecoder().decode(decrypted));
}


async function readResponseBody(response, sessionKey) {
  const payload = await response.json().catch(() => null);

  let result;

  if (payload?.version === 1) {
    try {
      result = await decryptJson(payload, sessionKey);
    } catch {
      throw new Error("Unable to decrypt the server response.");
    }
  } else {
    // Some errors, such as an expired session, are returned
    // before the server can encrypt the response.
    if (!response.ok) {
      throw new Error(
        payload?.message || `Encrypted request failed (${response.status}).`,
      );
    }

    throw new Error("The server returned an invalid encrypted response.");
  }

  // Encrypted error responses must also be handled as errors.
  if (!response.ok) {
    throw new Error(
      result?.message || `Encrypted request failed (${response.status}).`,
    );
  }

  return result;
}




export async function sendEncryptedChat(
  message,
  {
    conversationId,
    accessToken,
    profileId,
    responseLanguage = "auto",
  } = {},
) {
  // Validate the requested response language.
  const allowedLanguages = ["auto", "en", "mr", "hi"];

  if (!allowedLanguages.includes(responseLanguage)) {
    throw new Error("Invalid response language.");
  }

  // Create a fresh session for this request.
  const session = await createSession();

  const requestData = {
    message,
    responseLanguage,
  };

  if (conversationId !== undefined && conversationId !== null) {
    requestData.conversationId = conversationId;
  }

  if (profileId !== undefined && profileId !== null) {
    requestData.profileId = profileId;
  }

  const encryptedPayload = await encryptJson(
    requestData,
    session.sessionKey,
  );

  const headers = {
    "Content-Type": "application/json",
    "x-crypto-session-id": session.sessionId,
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${AI_API_BASE_URL}/chat/encrypted`, {
    method: "POST",
    headers,
    body: JSON.stringify(encryptedPayload),
  });

  return readResponseBody(response, session.sessionKey);
}



export async function testEncryptedEcho(
  message = "Hello from React",
) {
  const session = await createSession();

  const encryptedPayload = await encryptJson(
    { message, test: true },
    session.sessionKey,
  );

  const response = await fetch(`${CRYPTO_API_BASE_URL}/echo`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-crypto-session-id": session.sessionId,
    },
    body: JSON.stringify(encryptedPayload),
  });

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(
      result?.message || "Encrypted echo request failed.",
    );
  }

  const encryptedResponse = await response.json();

  return decryptJson(encryptedResponse, session.sessionKey);
}
