function respondError(res, error, req) {
  const status = Number(error?.statusCode) || 500;
  if (status >= 500) {
    console.error("[TaskManagement API Error]", {
      method: req?.method,
      path: req?.originalUrl || req?.url,
      code: error?.code,
      name: error?.name,
      message: error?.message,
      stack: error?.stack,
    });
  }
  return res.status(status).json({ success: false, code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"), message: status < 500 ? error.message : "Internal server error." });
}
function inputFrom(body = {}) {
  const safeBody = body && typeof body === "object" ? body : {};
  const value = {};
  for (const key of ["title", "description", "categoryId", "taskTypeId", "parentTaskId", "domainKey", "status", "priority", "dueAt", "source"]) {
    if (Object.prototype.hasOwnProperty.call(safeBody, key)) value[key] = safeBody[key];
  }
  return value;
}
export function createTaskController({ service } = {}) {
  if (!service) throw new TypeError("A task service is required.");
  const owner = req => req.auth?.userId;
  return Object.freeze({
    async listAll(req, res) {
      try { const result = await service.listAll({ ownerUserId: owner(req), page: req.query.page, limit: req.query.limit, search: req.query.search, status: req.query.status, priority: req.query.priority, source: req.query.source, dueDateFrom: req.query.dueDateFrom, dueDateTo: req.query.dueDateTo, categoryId: req.query.categoryId, collectionId: req.query.collectionId, domainKey: req.query.domainKey, parentTaskId: req.query.parentTaskId, classificationType: req.query.classificationType, classificationId: req.query.classificationId, tagIds: req.query.tagIds, collectionScope: req.query.collectionScope, dependencyFilter: req.query.dependencyFilter }); return res.status(200).json({ success: true, data: result.rows, pagination: result.pagination }); }
      catch (error) { return respondError(res, error, req); }
    },
    async createIndependent(req, res) {
      try { const data = await service.createIndependent({ ownerUserId: owner(req), input: inputFrom(req.body) }); return res.status(201).json({ success: true, message: "Task created successfully.", data }); }
      catch (error) { return respondError(res, error, req); }
    },
    async getIndependent(req, res) {
      try { const data = await service.getIndependent({ taskId: req.params.taskId, ownerUserId: owner(req) }); return res.status(200).json({ success: true, data }); }
      catch (error) { return respondError(res, error, req); }
    },
    async updateIndependent(req, res) {
      try { const data = await service.updateIndependent({ taskId: req.params.taskId, ownerUserId: owner(req), input: inputFrom(req.body) }); return res.status(200).json({ success: true, message: "Task updated successfully.", data }); }
      catch (error) { return respondError(res, error, req); }
    },
    async archiveIndependent(req, res) {
      try { const data = await service.archiveIndependent({ taskId: req.params.taskId, ownerUserId: owner(req) }); return res.status(200).json({ success: true, message: "Task archived successfully.", data }); }
      catch (error) { return respondError(res, error, req); }
    },
    async permanentlyDeleteIndependent(req, res) {
      try { const data = await service.permanentlyDeleteIndependent({ taskId: req.params.taskId, ownerUserId: owner(req) }); return res.status(200).json({ success: true, message: "Task permanently deleted.", data }); }
      catch (error) { return respondError(res, error, req); }
    },
    async list(req, res) {
      try {
        const result = await service.list({ collectionId: req.params.collectionId, ownerUserId: owner(req), page: req.query.page, limit: req.query.limit, search: req.query.search, status: req.query.status, priority: req.query.priority, categoryId: req.query.categoryId, tagIds: req.query.tagIds, classificationType: req.query.classificationType, classificationId: req.query.classificationId });
        return res.status(200).json({ success: true, data: result.rows, pagination: result.pagination });
      } catch (error) { return respondError(res, error, req); }
    },
    async get(req, res) {
      try {
        const data = await service.get({ collectionId: req.params.collectionId, taskId: req.params.taskId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error, req); }
    },
    async create(req, res) {
      try {
        const data = await service.create({ collectionId: req.params.collectionId, ownerUserId: owner(req), input: inputFrom(req.body) });
        return res.status(201).json({ success: true, message: "Task created successfully.", data });
      } catch (error) { return respondError(res, error, req); }
    },
    async update(req, res) {
      try {
        const data = await service.update({ collectionId: req.params.collectionId, taskId: req.params.taskId, ownerUserId: owner(req), input: inputFrom(req.body) });
        return res.status(200).json({ success: true, message: "Task updated successfully.", data });
      } catch (error) { return respondError(res, error, req); }
    },
    async archive(req, res) {
      try {
        const data = await service.archive({ collectionId: req.params.collectionId, taskId: req.params.taskId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, message: "Task archived successfully.", data });
      } catch (error) { return respondError(res, error, req); }
    },
  });
}
