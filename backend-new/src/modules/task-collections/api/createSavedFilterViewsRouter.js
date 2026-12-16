import { Router } from "express";
import { Op } from "sequelize";

const FILTER_KEYS = new Set([
  "search", "status", "priority", "sourceFilter", "dueDateFrom", "dueDateTo",
  "domainFilter", "collectionFilter", "categoryFilter", "tagFilter",
  "parentFilter", "classificationType", "classificationId",
]);

function userId(req) {
  const id = Number(req.auth?.userId);
  if (!Number.isSafeInteger(id) || id <= 0) throw Object.assign(new Error("A valid authenticated user is required."), { statusCode: 401 });
  return id;
}

function safeFilters(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw Object.assign(new Error("Filter values must be an object."), { statusCode: 400 });
  }
  if (Object.keys(value).some((key) => !FILTER_KEYS.has(key))) {
    throw Object.assign(new Error("Unsupported filter field."), { statusCode: 400 });
  }
  if (JSON.stringify(value).length > 12000) {
    throw Object.assign(new Error("Saved filters are too large."), { statusCode: 400 });
  }
  return value;
}

function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({
    success: false,
    code: error?.code || (status === 500 ? "SAVED_FILTER_VIEW_FAILED" : "VALIDATION_ERROR"),
    message: status >= 500 ? "Unable to process saved filter views." : error.message,
  });
}

export function createSavedFilterViewsRouter({ UserSavedFilterView } = {}) {
  if (!UserSavedFilterView) throw new TypeError("UserSavedFilterView model is required.");
  const router = Router();

  router.get("/", async (req, res) => {
    try {
      const rows = await UserSavedFilterView.findAll({
        where: { user_id: userId(req) },
        attributes: ["id", "name", "filters", "created_at", "updated_at"],
        order: [["updated_at", "DESC"], ["id", "DESC"]],
      });
      return res.status(200).json({ success: true, data: rows.map((row) => row.get ? row.get({ plain: true }) : row) });
    } catch (error) { return respondError(res, error); }
  });

  router.post("/", async (req, res) => {
    try {
      const owner = userId(req);
      const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 80) : "";
      if (!name) throw Object.assign(new Error("A saved view name is required."), { statusCode: 400 });
      const filters = safeFilters(req.body?.filters);
      const timestamp = new Date().toISOString();
      const existing = await UserSavedFilterView.findOne({
        where: { user_id: owner, name: { [Op.iLike]: name } },
      });
      let row;
      if (existing) {
        await existing.update({ name, filters, updated_at: timestamp });
        row = existing;
      } else {
        row = await UserSavedFilterView.create({
          user_id: owner, name, filters, created_at: timestamp, updated_at: timestamp,
        });
      }
      return res.status(existing ? 200 : 201).json({
        success: true, message: "Filter view saved.", data: row.get ? row.get({ plain: true }) : row,
      });
    } catch (error) { return respondError(res, error); }
  });

  router.delete("/:viewId", async (req, res) => {
    try {
      const owner = userId(req);
      const id = Number(req.params.viewId);
      if (!Number.isSafeInteger(id) || id <= 0) throw Object.assign(new Error("A valid saved view id is required."), { statusCode: 400 });
      const deleted = await UserSavedFilterView.destroy({ where: { id, user_id: owner } });
      if (!deleted) throw Object.assign(new Error("Saved filter view was not found."), { statusCode: 404 });
      return res.status(200).json({ success: true, message: "Filter view deleted." });
    } catch (error) { return respondError(res, error); }
  });

  return router;
}
