function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({ success: false, code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"), message: status < 500 ? error.message : "Internal server error." });
}

export function createTaskTagAssignmentController({ service } = {}) {
  if (!service) throw new TypeError("A task tag assignment service is required.");
  const owner = req => req.auth?.userId;
  return Object.freeze({
    async list(req, res) {
      try {
        const data = await service.list({ collectionId: req.params.collectionId, taskId: req.params.taskId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, data });
      } catch (error) { return respondError(res, error); }
    },
    async assign(req, res) {
      try {
        const data = await service.assign({ collectionId: req.params.collectionId, taskId: req.params.taskId, tagId: req.params.tagId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, message: "Tag assigned to task.", data });
      } catch (error) { return respondError(res, error); }
    },
    async unassign(req, res) {
      try {
        const data = await service.unassign({ collectionId: req.params.collectionId, taskId: req.params.taskId, tagId: req.params.tagId, ownerUserId: owner(req) });
        return res.status(200).json({ success: true, message: "Tag removed from task.", data });
      } catch (error) { return respondError(res, error); }
    },
  });
}
