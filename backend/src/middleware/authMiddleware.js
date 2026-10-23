
import { verifyAccessToken } from "../utils/jwt.js";
import { findUserById } from "../models/userModel.js";

export function authenticateToken(req, res, next) {
  const authHeader = req.get("Authorization");

  // 1. Authorization header check
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please provide a Bearer token.",
    });
  }

  const token = authHeader.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token is missing.",
    });
  }

  // 2. Verify JWT signature, issuer, audience and expiry
  let payload;

  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Access token has expired. Please log in again.",
      });
    }

    if (
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token.",
      });
    }

    // Configuration or unexpected errors should reach Express
    return next(error);
  }

  // 3. Validate the subject (user ID)
  if (
    typeof payload.sub !== "string" ||
    !/^[1-9]\d*$/.test(payload.sub)
  ) {
    return res.status(401).json({
      success: false,
      message: "Invalid access token subject.",
    });
  }

  // 4. Fetch the current user from SQLite
  let user;

  try {
    user = findUserById(Number(payload.sub));
  } catch (error) {
    return next(error);
  }

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "User account not found.",
    });
  }

  // 5. Reject disabled accounts
  if (user.is_active !== 1) {
    return res.status(401).json({
      success: false,
      message: "Your account is inactive. Please contact the administrator.",
    });
  }

  // 6. Trust current database values, not role claims in the JWT
  req.user = {
    id: user.id,
    email: user.email,
    roleId: user.role_id,
    isMasterAdmin: user.is_master_admin === 1,
    createdAt: user.created_at,
  };

  next();
}
