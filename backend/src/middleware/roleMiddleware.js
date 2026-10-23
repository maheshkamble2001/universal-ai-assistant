
export function requireRole(...allowedRoles) {
  return function (req, res, next) {
    // Authentication middleware must run first.
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const roleMap = {
      1: "MASTER_ADMIN",
      2: "USER",
    };

    const currentRole = roleMap[req.user.roleId];

    if (!currentRole || !allowedRoles.includes(currentRole)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }

    // Extra consistency check for the Master Admin role.
    if (
      currentRole === "MASTER_ADMIN" &&
      req.user.isMasterAdmin !== true
    ) {
      return res.status(403).json({
        success: false,
        message: "Master Admin privileges are required.",
      });
    }

    next();
  };
}
