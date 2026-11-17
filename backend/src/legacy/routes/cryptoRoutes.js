
import express from "express";
import {
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from "node:crypto";

import {
  createCryptoSession,
  getCryptoSessionKey,
} from "../../services/cryptoSessionStore.js";

import {
  encryptJson,
  decryptJson,
} from "../../utils/crypto.js";

const router = express.Router();

const HKDF_INFO = Buffer.from(
  "universal-ai-assistant:v1",
  "utf8"
);

router.post("/session", (req, res) => {
  let sessionKey;
  let sharedSecret;

  try {
    const { clientPublicKey } = req.body ?? {};

    if (
      typeof clientPublicKey !== "string" ||
      !/^[A-Za-z0-9_-]+$/.test(clientPublicKey) ||
      clientPublicKey.length > 512
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid client public key is required.",
      });
    }

    const clientKey = createPublicKeyFromClient(clientPublicKey);

    if (
      clientKey.asymmetricKeyType !== "ec" ||
      clientKey.asymmetricKeyDetails?.namedCurve !== "prime256v1"
    ) {
      return res.status(400).json({
        success: false,
        message: "Client key must use ECDH P-256.",
      });
    }

    const { publicKey, privateKey } = generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });

    sharedSecret = diffieHellman({
      privateKey,
      publicKey: clientKey,
    });

    const salt = randomBytes(32);

    sessionKey = Buffer.from(
      hkdfSync(
        "sha256",
        sharedSecret,
        salt,
        HKDF_INFO,
        32
      )
    );

    const session = createCryptoSession(sessionKey);

    return res.status(201).json({
      success: true,
      data: {
        sessionId: session.sessionId,
        serverPublicKey: publicKey
          .export({ format: "der", type: "spki" })
          .toString("base64url"),
        salt: salt.toString("base64url"),
        expiresAt: session.expiresAt,
        algorithm: "ECDH-P256/HKDF-SHA256/AES-256-GCM",
      },
    });
  } catch (error) {
    console.error("Crypto session creation failed:", error.message);

    return res.status(400).json({
      success: false,
      message: "Unable to create crypto session.",
    });
  } finally {
    sharedSecret?.fill(0);
    sessionKey?.fill(0);
  }
});

function createPublicKeyFromClient(clientPublicKey) {
  const { createPublicKey } = requireCryptoModule();

  return createPublicKey({
    key: Buffer.from(clientPublicKey, "base64url"),
    format: "der",
    type: "spki",
  });
}

function requireCryptoModule() {
  return { createPublicKey };
}



if (process.env.NODE_ENV !== "production") {
  router.post("/echo", (req, res) => {
    const sessionId = req.get("x-crypto-session-id");
    const key = getCryptoSessionKey(sessionId);

    if (!key) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired crypto session.",
      });
    }

    try {
      const receivedData = decryptJson(req.body, key);

      const encryptedResponse = encryptJson(
        {
          success: true,
          message: "Encrypted communication successful.",
          receivedData,
        },
        key,
      );

      return res.status(200).json(encryptedResponse);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Unable to process encrypted payload.",
      });
    } finally {
      key.fill(0);
    }
  });
}


export default router;
