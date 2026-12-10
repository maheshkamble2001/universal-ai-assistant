import express from "express";
import {
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from "node:crypto";

import { createCryptoSession } from "../../services/cryptoSessionStore.js";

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

    const clientKey = createPublicKey({
      key: Buffer.from(clientPublicKey, "base64url"),
      format: "der",
      type: "spki",
    });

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

if (process.env.NODE_ENV !== "production") {
  // The shared API transport middleware decrypts the request and encrypts this response.
  router.post("/echo", (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Encrypted communication successful.",
      receivedData: req.body,
    });
  });
}

export default router;
