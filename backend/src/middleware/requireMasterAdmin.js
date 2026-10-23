
export function requireMasterAdmin(req, res, next) {
  // authenticateToken must run before this middleware.
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  if (req.user.isMasterAdmin !== true) {
    return res.status(403).json({
      success: false,
      message: "Master Admin access is required.",
    });
  }

  return next();
}
