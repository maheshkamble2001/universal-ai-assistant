function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({ success: false, code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"), message: status < 500 ? error.message : "Internal server error." });
}
export function createTaskTaxonomyController({ service } = {}) {
  if (!service) throw new TypeError("A task taxonomy service is required.");
  const owner = req => req.auth?.userId;
  return Object.freeze({
    async listCategories(req, res) {
      try {
        const data = await service.listCategories({ collectionId: req.params.collectionId, ownerUserId: owner(req), search: req.query.search, status: req.query.status });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async createCategory(req, res) {
      try {
        const data = await service.createCategory({ collectionId: req.params.collectionId, ownerUserId: owner(req), input: req.body });
        return res.status(201).json({ success: true, message: "Category created successfully.", data });
      } catch (error) { return respondError(res, error); }
    },
    async updateCategory(req, res) {
      try {
        const data = await service.updateCategory({ collectionId: req.params.collectionId, categoryId: req.params.categoryId, ownerUserId: owner(req), input: req.body });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async archiveCategory(req, res) {
      try {
        const data = await service.archiveCategory({ collectionId: req.params.collectionId, categoryId: req.params.categoryId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async listTaskTypes(req, res) {
      try {
        const data = await service.listTaskTypes({ collectionId: req.params.collectionId, categoryId: req.params.categoryId, ownerUserId: owner(req), search: req.query.search, status: req.query.status });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async createTaskType(req, res) {
      try {
        const data = await service.createTaskType({ collectionId: req.params.collectionId, categoryId: req.params.categoryId, ownerUserId: owner(req), input: req.body });
        return res.status(201).json({ success: true, message: "Task type created successfully.", data });
      } catch (error) { return respondError(res, error); }
    },
    async updateTaskType(req, res) {
      try {
        const data = await service.updateTaskType({ collectionId: req.params.collectionId, categoryId: req.params.categoryId, taskTypeId: req.params.taskTypeId, ownerUserId: owner(req), input: req.body });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async archiveTaskType(req, res) {
      try {
        const data = await service.archiveTaskType({ collectionId: req.params.collectionId, categoryId: req.params.categoryId, taskTypeId: req.params.taskTypeId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
  });
}
