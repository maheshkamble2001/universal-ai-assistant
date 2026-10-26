import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

const JWT_ISSUER = "universal-ai-assistant";
const JWT_AUDIENCE = "universal-ai-assistant-api";
const JWT_ALGORITHM = "HS256";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return secret;
};

export const signAccessToken = (user, sessionId = randomUUID()) => {
  const accessToken = jwt.sign(
    {
      roleId: user.role_id,
      isMasterAdmin: user.is_master_admin === 1,
      sid: sessionId,
    },
    getJwtSecret(),
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      subject: String(user.id),
    }
  );

  return {
    accessToken,
    sessionId,
  };
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
};