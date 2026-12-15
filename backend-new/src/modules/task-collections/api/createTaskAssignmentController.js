function respondError(res, error) { const status = Number(error?.statusCode) || 500; return res.status(status).json({ success: false, code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"), message: status < 500 ? error.message : "Internal server error." }); }
export function createTaskAssignmentController({ service } = {}) {
  if (!service) throw new TypeError("A task assignment service is required.");
  return Object.freeze({
    async list(req, res) { try { return res.status(200).json({ success: true, data: await service.list({ collectionId: req.params.collectionId, taskId: req.params.taskId, ownerUserId: req.auth?.userId }) }); } catch (error) { return respondError(res, error); } },
    async create(req, res) { try { return res.status(201).json({ success: true, message: "Task assignment created.", data: await service.create({ collectionId: req.params.collectionId, taskId: req.params.taskId, ownerUserId: req.auth?.userId, input: req.body }) }); } catch (error) { return respondError(res, error); } },
    async archive(req, res) { try { return res.status(200).json({ success: true, message: "Task assignment removed.", data: await service.archive({ collectionId: req.params.collectionId, taskId: req.params.taskId, assignmentId: req.params.assignmentId, ownerUserId: req.auth?.userId }) }); } catch (error) { return respondError(res, error); } },
  });
}
