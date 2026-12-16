function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({
    success: false,
    code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"),
    message: status < 500 ? error.message : "Internal server error.",
  });
}

export function createTaskCollectionController({ service } = {}) {
  if (!service) throw new TypeError("A task collection service is required.");
  const ownerUserId = req => req.auth?.userId;

  return Object.freeze({
    async list(req, res) {
      try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
        const result = await service.list({ ownerUserId: ownerUserId(req), page, limit, search: req.query.search, status: req.query.status });
        const totalPages = Math.ceil(result.count / limit);
        return res.status(200).json({
          success: true,
          message: "Task collections retrieved successfully.",
          data: result.rows,
          pagination: { page, limit, totalRecords: result.count, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 },
        });
      } catch (error) { return respondError(res, error); }
    },

    async get(req, res) {
      try {
        const data = await service.get({ id: req.params.id, ownerUserId: ownerUserId(req) });
        return res.status(200).json({ success: true, message: "Task collection retrieved successfully.", data });
      } catch (error) { return respondError(res, error); }
    },

    async create(req, res) {
      try {
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const input = { name: body.name, description: body.description, visibility: body.visibility, domainKey: body.domainKey, primaryManagementType: body.primaryManagementType, primaryManagementRecordId: body.primaryManagementRecordId, source: body.source === "AI" ? "AI" : "MANUAL" };
        const data = await service.create({ input, ownerUserId: ownerUserId(req) });
        return res.status(201).json({ success: true, message: "Task collection created successfully.", data });
      } catch (error) { return respondError(res, error); }
    },

    async update(req, res) {
      try {
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const input = { name: body.name, description: body.description, visibility: body.visibility, domainKey: body.domainKey, primaryManagementType: body.primaryManagementType, primaryManagementRecordId: body.primaryManagementRecordId, status: body.status };
        const data = await service.update({ id: req.params.id, input, ownerUserId: ownerUserId(req) });
        return res.status(200).json({ success: true, message: "Task collection updated successfully.", data });
      } catch (error) { return respondError(res, error); }
    },

    async archive(req, res) {
      try {
        const data = await service.archive({ id: req.params.id, ownerUserId: ownerUserId(req) });
        return res.status(200).json({ success: true, message: "Task collection archived successfully.", data });
      } catch (error) { return respondError(res, error); }
    },
  });
}
