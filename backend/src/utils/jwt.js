
import jwt from "jsonwebtoken";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error("JWT_SECRET must contain at least 64 characters.");
  }

  return secret;
}

export function signAccessToken(user) {
  return jwt.sign(
    {
      roleId: user.role_id,
      isMasterAdmin: user.is_master_admin === 1,
    },
    getJwtSecret(),
    {
      subject: String(user.id),
      issuer: "universal-ai-assistant",
      audience: "universal-ai-assistant-api",
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
      algorithm: "HS256",
    }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), {
    issuer: "universal-ai-assistant",
    audience: "universal-ai-assistant-api",
    algorithms: ["HS256"],
  });
}
