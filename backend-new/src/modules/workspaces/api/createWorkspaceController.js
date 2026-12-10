import { requireMasterAdmin } from "../../authorization/domain/rolePolicy.js";
function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({ success: false, message: status < 500 ? error.message : "Internal server error." });
}
function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}
export function createWorkspaceController({ workspaceService } = {}) {
  if (!workspaceService || typeof workspaceService.list !== "function" || typeof workspaceService.create !== "function") throw new TypeError("A workspace service is required.");
  const assertMasterAdmin = req => {
    if (!requireMasterAdmin(req.auth)) throw Object.assign(new Error("Master Admin privileges are required."), { statusCode: 403 });
  };
  return Object.freeze({
    async list(req, res) {
      try {
        assertMasterAdmin(req);
        const page = positiveInteger(req.query.page, 1);
        const limit = Math.min(100, positiveInteger(req.query.limit, 10));
        const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
        const result = await workspaceService.list({ limit, offset: (page - 1) * limit, search });
        const totalPages = Math.ceil(result.count / limit);
        const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
        const rows = currentPage === page ? result.rows : (await workspaceService.list({ limit, offset: (currentPage - 1) * limit, search })).rows;
        return res.status(200).json({
          success: true, message: "Workspaces retrieved successfully.", data: rows,
          pagination: { page: currentPage, limit, totalRecords: result.count, totalPages, hasNextPage: currentPage < totalPages, hasPreviousPage: currentPage > 1 && totalPages > 0 },
        });
      } catch (error) { return respondError(res, error); }
    },
    async create(req, res) {
      try {
        assertMasterAdmin(req);
        const workspace = await workspaceService.create({ name: req.body?.name, ownerUserId: req.auth.userId });
        return res.status(201).json({ success: true, message: "Workspace created successfully.", data: workspace });
      } catch (error) { return respondError(res, error); }
    },
  });
}
