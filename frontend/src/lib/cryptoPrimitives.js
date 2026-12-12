const MAX_ENCRYPTED_JSON_BYTES = 56 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Invalid encrypted API payload encoding.");
  }
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  if (encodeBase64Url(bytes) !== value) {
    throw new Error("Invalid encrypted API payload encoding.");
  }
  return bytes;
}

export async function encryptJsonPayload(value, key) {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new Error("Request payload must be JSON serializable.");
  const plaintext = encoder.encode(serialized);
  if (plaintext.byteLength > MAX_ENCRYPTED_JSON_BYTES) {
    throw new Error("Encrypted API payload exceeds the 56 MB limit.");
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, tagLength: 128 }, key, plaintext,
  ));
  return {
    version: 1,
    iv: encodeBase64Url(iv),
    ciphertext: encodeBase64Url(encrypted.slice(0, -16)),
    tag: encodeBase64Url(encrypted.slice(-16)),
  };
}

export async function decryptJsonPayload(payload, key) {
  if (!payload || payload.version !== 1 || typeof payload.iv !== "string" ||
      typeof payload.ciphertext !== "string" || typeof payload.tag !== "string") {
    throw new Error("Encrypted API response has an unsupported format.");
  }
  const iv = decodeBase64Url(payload.iv);
  const ciphertext = decodeBase64Url(payload.ciphertext);
  const tag = decodeBase64Url(payload.tag);
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length > MAX_ENCRYPTED_JSON_BYTES) {
    throw new Error("Encrypted API response has an invalid size.");
  }
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, tagLength: 128 }, key,
    new Uint8Array([...ciphertext, ...tag]),
  );
  return JSON.parse(decoder.decode(plaintext));
}
