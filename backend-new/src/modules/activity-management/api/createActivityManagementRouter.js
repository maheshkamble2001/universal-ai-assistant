import { Router } from "express";

export function createActivityManagementRouter({ authenticate, service } = {}) {
  if (typeof authenticate !== "function" || !service) throw new TypeError("Activity Management dependencies are required.");
  const router = Router();
  router.get("/", authenticate, async (req, res) => {
    if (Number(req.auth?.roleId) !== 1 || req.auth?.isMasterAdmin !== true) {
      return res.status(403).json({ success: false, code: "MASTER_ADMIN_REQUIRED", message: "Master Admin access is required." });
    }
    try {
      const data = await service.list({
        limit: req.query.limit,
        offset: req.query.offset,
        search: typeof req.query.search === "string" ? req.query.search.slice(0, 200) : "",
        actorType: typeof req.query.actorType === "string" ? req.query.actorType.slice(0, 30) : "",
        module: typeof req.query.module === "string" ? req.query.module.slice(0, 100) : "",
        outcome: typeof req.query.outcome === "string" ? req.query.outcome.slice(0, 40) : "",
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return res.status(500).json({ success: false, code: "ACTIVITY_LIST_FAILED", message: "Activity records are temporarily unavailable." });
    }
  });
  return router;
}
