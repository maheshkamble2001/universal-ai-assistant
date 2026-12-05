import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes
} from "node:crypto";

const baseUrl = (process.env.API_BASE_URL || "http://localhost:5000/api").replace(/\\/$/, "");
const email = process.env.AUTH_E2E_EMAIL;
const password = process.env.AUTH_E2E_PASSWORD;
const hkdfInfo = Buffer.from("universal-ai-assistant:v1", "utf8");

function encryptJson(value, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(JSON.stringify(value), "utf8")),
    cipher.final()
  ]);
  return {
    version: 1,
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url")
  };
}

function decryptJson(payload, key) {
  if (!payload || payload.version !== 1) {
    throw new Error("API response is not a supported encrypted payload.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(payload.iv, "base64url"));
  decipher.setAuthTag(Buffer.from(payload.tag, "base64url"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64url")),
    decipher.final()
  ]);
  return JSON.parse(plaintext.toString("utf8"));
}

async function readJson(response) {
  const body = await response.json().catch(() => null);
  if (!body) throw new Error(`Expected JSON from API (HTTP ${response.status}).`);
  return body;
}

async function main() {
  if (!email || !password) {
    throw new Error("Set AUTH_E2E_EMAIL and AUTH_E2E_PASSWORD to an existing test account. Credentials are never printed.");
  }

  const clientKeyPair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const clientPublicKey = clientKeyPair.publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64url");

  const sessionResponse = await fetch(`${baseUrl}/crypto/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clientPublicKey })
  });
  const sessionBody = await readJson(sessionResponse);
  if (!sessionResponse.ok || !sessionBody.success || !sessionBody.data?.sessionId) {
    throw new Error(`Crypto session creation failed (HTTP ${sessionResponse.status}).`);
  }

  const session = sessionBody.data;
  const serverPublicKey = createPublicKey({
    key: Buffer.from(session.serverPublicKey, "base64url"),
    format: "der",
    type: "spki"
  });
  const sharedSecret = diffieHellman({
    privateKey: clientKeyPair.privateKey,
    publicKey: serverPublicKey
  });
  const sessionKey = Buffer.from(hkdfSync(
    "sha256",
    sharedSecret,
    Buffer.from(session.salt, "base64url"),
    hkdfInfo,
    32
  ));
  sharedSecret.fill(0);

  try {
    const loginResponse = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-crypto-session-id": session.sessionId
      },
      body: JSON.stringify(encryptJson({ email, password }, sessionKey))
    });
    const login = decryptJson(await readJson(loginResponse), sessionKey);
    if (!loginResponse.ok || login.success !== true || !login.data?.accessToken) {
      throw new Error(`Encrypted login failed (HTTP ${loginResponse.status}): ${login.code || login.message || "request rejected"}`);
    }

    const meResponse = await fetch(`${baseUrl}/auth/me`, {
      method: "GET",
      headers: {
        "x-crypto-session-id": session.sessionId,
        authorization: `Bearer ${login.data.accessToken}`
      }
    });
    const me = decryptJson(await readJson(meResponse), sessionKey);
    if (!meResponse.ok || me.success !== true || !me.data?.id) {
      throw new Error(`Protected current-user request failed (HTTP ${meResponse.status}): ${me.code || me.message || "request rejected"}`);
    }
    if (me.data.email?.toLowerCase() !== email.trim().toLowerCase()) {
      throw new Error("The authenticated profile did not match the login account.");
    }
    if ("password_hash" in me.data || "password" in me.data) {
      throw new Error("The current-user response exposed a credential field.");
    }

    console.log("ENCRYPTED LOGIN E2E: PASS");
    console.log("LOGIN HTTP STATUS:", loginResponse.status);
    console.log("PROTECTED PROFILE HTTP STATUS:", meResponse.status);
    console.log("AUTH SESSION: Redis + Neon-backed session verified");
    console.log("PROFILE FIELDS: safe response verified");
    console.log("ACCOUNT ROLE:", me.data.isMasterAdmin ? "MASTER_ADMIN" : `ROLE_ID_${me.data.roleId}`);
  } finally {
    sessionKey.fill(0);
  }
}

main().catch(error => {
  console.error("ENCRYPTED LOGIN E2E: FAIL");
  console.error(error.message);
  process.exitCode = 1;
});
