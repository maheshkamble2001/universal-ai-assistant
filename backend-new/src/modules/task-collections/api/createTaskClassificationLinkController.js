function respondError(res, error) {
  const status = Number(error?.statusCode) || 500;
  return res.status(status).json({ success: false, code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"), message: status < 500 ? error.message : "Internal server error." });
}
export function createTaskClassificationLinkController({ service } = {}) {
  if (!service) throw new TypeError("A task classification link service is required.");
  return Object.freeze({
    async list(req, res) {
      try { return res.status(200).json({ success: true, data: await service.list({ collectionId: req.params.collectionId || null, taskId: req.params.taskId, ownerUserId: req.auth?.userId }) }); }
      catch (error) { return respondError(res, error); }
    },
    async suggest(req, res) {
      try { return res.status(200).json({ success: true, data: await service.suggestForTask({ collectionId: req.params.collectionId || null, taskId: req.params.taskId, ownerUserId: req.auth?.userId }) }); }
      catch (error) { return respondError(res, error); }
    },
    async create(req, res) {
      try { return res.status(201).json({ success: true, message: "Classification linked to task.", data: await service.create({ collectionId: req.params.collectionId || null, taskId: req.params.taskId, ownerUserId: req.auth?.userId, input: req.body }) }); }
      catch (error) { return respondError(res, error); }
    },
    async updateRelationship(req, res) {
      try { return res.status(200).json({ success: true, message: "Classification relationship updated.", data: await service.updateRelationship({ collectionId: req.params.collectionId || null, taskId: req.params.taskId, linkId: req.params.linkId, ownerUserId: req.auth?.userId, relationshipType: req.body?.relationshipType }) }); }
      catch (error) { return respondError(res, error); }
    },
    async archive(req, res) {
      try { return res.status(200).json({ success: true, message: "Classification link archived.", data: await service.archive({ collectionId: req.params.collectionId || null, taskId: req.params.taskId, linkId: req.params.linkId, ownerUserId: req.auth?.userId }) }); }
      catch (error) { return respondError(res, error); }
    },
  });
}
