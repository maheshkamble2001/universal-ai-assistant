function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({
    success: false,
    code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"),
    message: status < 500 ? error.message : "Internal server error.",
  });
}
function inputFrom(body = {}) {
  const safeBody = body && typeof body === "object" ? body : {};
  const value = {};
  for (const key of ["name", "color", "description"]) {
    if (Object.prototype.hasOwnProperty.call(safeBody, key)) value[key] = safeBody[key];
  }
  return value;
}

export function createTaskTagController({ service } = {}) {
  if (!service) throw new TypeError("A task tag service is required.");
  const owner = req => req.auth?.userId;
  return Object.freeze({
    async list(req, res) {
      try {
        const data = await service.list({
          collectionId: req.params.collectionId,
          ownerUserId: owner(req),
          search: req.query.search,
          status: req.query.status,
        });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async create(req, res) {
      try {
        const data = await service.create({
          collectionId: req.params.collectionId,
          ownerUserId: owner(req),
          input: inputFrom(req.body),
        });
        return res.status(201).json({ success: true, message: "Task tag created successfully.", data });
      } catch (error) { return respondError(res, error); }
    },
    async update(req, res) {
      try {
        const data = await service.update({
          collectionId: req.params.collectionId,
          tagId: req.params.tagId,
          ownerUserId: owner(req),
          input: inputFrom(req.body),
        });
        return res.status(200).json({ success: true, message: "Task tag updated successfully.", data });
      } catch (error) { return respondError(res, error); }
    },
    async archive(req, res) {
      try {
        const data = await service.archive({
          collectionId: req.params.collectionId,
          tagId: req.params.tagId,
          ownerUserId: owner(req),
        });
        return res.status(200).json({ success: true, message: "Task tag archived successfully.", data });
      } catch (error) { return respondError(res, error); }
    },
  });
}
