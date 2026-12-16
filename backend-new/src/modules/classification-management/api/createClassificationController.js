import { resolveClassificationType } from "../domain/classificationPolicy.js";

function respondError(res, error) {
   console.error("[CLASSIFICATION API ERROR]", {
    message: error?.message,
    name: error?.name,
    code: error?.code,
    databaseCode: error?.original?.code || error?.parent?.code,
    databaseMessage: error?.original?.message || error?.parent?.message,
    stack: error?.stack,
  });

  const databaseCode = error?.original?.code || error?.parent?.code;
  const status = Number(error?.statusCode) || (databaseCode === "42P01" ? 503 : databaseCode === "23505" ? 409 : 500);
  return res.status(status).json({ success: false, code: error?.code || (databaseCode === "42P01" ? "CLASSIFICATION_SCHEMA_NOT_READY" : databaseCode === "23505" ? "CLASSIFICATION_DUPLICATE" : "CLASSIFICATION_REQUEST_FAILED"), message: status < 500 ? error.message : databaseCode === "42P01" ? "Classification database schema is not installed. Apply src/database/schema/classification_management.sql to Supabase." : "Classification service is temporarily unavailable." });
}

export function createClassificationController({ service } = {}) {
  if (!service) throw new TypeError("A classification service is required.");
  const resolveType = (req) => {
    const definition = resolveClassificationType(req.params.type);
    if (!definition) throw Object.assign(new Error("Unknown classification type."), { code: "CLASSIFICATION_TYPE_NOT_FOUND", statusCode: 404 });
    return definition.key;
  };
  const ownerUserId = (req) => req.auth?.userId;

  return Object.freeze({
    async listCandidates(req, res) {
      try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
        const result = await service.listCandidates({
          ownerUserId: ownerUserId(req), page, limit, search: req.query.search,
          kind: req.query.kind, status: req.query.status || "PENDING", dimension: req.query.dimension,
        });
        return res.status(200).json({ success: true, data: result.rows, pagination: { page, limit, totalRecords: result.count, totalPages: Math.ceil(result.count / limit) } });
      } catch (error) { return respondError(res, error); }
    },
    async createCandidate(req, res) {
      try {
        return res.status(201).json({ success: true, message: "Candidate added for review.", data: await service.createCandidate({ ownerUserId: ownerUserId(req), input: req.body || {} }) });
      } catch (error) { return respondError(res, error); }
    },
    async groupCandidates(req, res) {
      try {
        const result = await service.groupCandidates({
          ownerUserId: ownerUserId(req),
          status: req.query.status || "ALL",
          kind: req.query.kind,
        });
        return res.status(200).json({ success: true, data: result });
      } catch (error) { return respondError(res, error); }
    },
    async detectCandidateOverlaps(req, res) {
      try {
        const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
        const result = await service.detectCandidateOverlaps({ ownerUserId: ownerUserId(req), id: req.params.id, limit });
        return res.status(200).json({ success: true, data: result });
      } catch (error) { return respondError(res, error); }
    },
    async reviewCandidate(req, res) {
      try {
        return res.status(200).json({ success: true, message: "Candidate review saved.", data: await service.reviewCandidate({ ownerUserId: ownerUserId(req), id: req.params.id, input: req.body || {} }) });
      } catch (error) { return respondError(res, error); }
    },
    async list(req, res) {
      try {
        const type = resolveType(req);
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
        const result = await service.list({ type, ownerUserId: ownerUserId(req), page, limit, search: req.query.search, status: req.query.status || "ACTIVE" });
        return res.status(200).json({ success: true, data: result.rows, pagination: { page, limit, totalRecords: result.count, totalPages: Math.ceil(result.count / limit) } });
      } catch (error) { return respondError(res, error); }
    },
    async listTaskLinks(req, res) {
      try {
        return res.status(200).json({
          success: true,
          data: await service.listTaskLinks({
            type: resolveType(req),
            id: req.params.id,
            ownerUserId: ownerUserId(req),
          }),
        });
      } catch (error) { return respondError(res, error); }
    },
    async get(req, res) {
      try { return res.status(200).json({ success: true, data: await service.get({ type: resolveType(req), id: req.params.id, ownerUserId: ownerUserId(req) }) }); }
      catch (error) { return respondError(res, error); }
    },
    async create(req, res) {
      try { return res.status(201).json({ success: true, message: "Classification created.", data: await service.create({ type: resolveType(req), input: req.body || {}, ownerUserId: ownerUserId(req) }) }); }
      catch (error) { return respondError(res, error); }
    },
    async update(req, res) {
      try { return res.status(200).json({ success: true, message: "Classification updated.", data: await service.update({ type: resolveType(req), id: req.params.id, input: req.body || {}, ownerUserId: ownerUserId(req) }) }); }
      catch (error) { return respondError(res, error); }
    },
    async archive(req, res) {
      try { return res.status(200).json({ success: true, message: "Classification archived.", data: await service.archive({ type: resolveType(req), id: req.params.id, ownerUserId: ownerUserId(req) }) }); }
      catch (error) { return respondError(res, error); }
    },
  });
}
