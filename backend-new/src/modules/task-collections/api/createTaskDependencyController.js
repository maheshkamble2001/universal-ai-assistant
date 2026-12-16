function respondError(res, error) { const status = Number(error?.statusCode) || 500; return res.status(status).json({ success: false, code: error?.code || (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED"), message: status < 500 ? error.message : "Internal server error." }); }
export function createTaskDependencyController({ service } = {}) {
  if (!service) throw new TypeError("A task dependency service is required.");
  return Object.freeze({
    async graph(req, res) { try { return res.status(200).json({ success: true, data: await service.graph({ scope: req.query.scope, collectionId: req.query.collectionId, ownerUserId: req.auth?.userId }) }); } catch (error) { return respondError(res, error); } },
    async list(req, res) { try { return res.status(200).json({ success: true, data: await service.list({ collectionId: req.params.collectionId ?? null, taskId: req.params.taskId, ownerUserId: req.auth?.userId }) }); } catch (error) { return respondError(res, error); } },
    async create(req, res) { try { return res.status(201).json({ success: true, message: "Task dependency created.", data: await service.create({ collectionId: req.params.collectionId ?? null, taskId: req.params.taskId, ownerUserId: req.auth?.userId, input: req.body }) }); } catch (error) { return respondError(res, error); } },
    async archive(req, res) { try { return res.status(200).json({ success: true, message: "Task dependency archived.", data: await service.archive({ collectionId: req.params.collectionId ?? null, taskId: req.params.taskId, dependencyId: req.params.dependencyId, ownerUserId: req.auth?.userId }) }); } catch (error) { return respondError(res, error); } },
  });
}
