import { createClassificationError, validateClassificationInput } from "../domain/classificationPolicy.js";
import { findClassificationCandidateOverlaps } from "../domain/candidateSimilarity.js";

export function createClassificationService({ repository } = {}) {
  if (!repository) throw new TypeError("A classification repository is required.");

  return Object.freeze({
    async listCandidates({ ownerUserId, page = 1, limit = 50, search = "", kind, status = "PENDING", dimension }) {
      if (!Number.isSafeInteger(Number(ownerUserId)) || Number(ownerUserId) < 1) throw createClassificationError("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      if (!["PENDING", "IN_REVIEW", "ACCEPTED", "MERGED", "REJECTED", "ALL"].includes(status)) throw createClassificationError("Candidate review status is invalid.", "CLASSIFICATION_CANDIDATE_STATUS_INVALID");
      if (kind && !["TYPE", "ATTRIBUTE", "CONTEXT_DIMENSION", "RELATIONSHIP"].includes(kind)) throw createClassificationError("Candidate kind is invalid.", "CLASSIFICATION_CANDIDATE_KIND_INVALID");
      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
      return repository.listCandidates({
        page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit,
        search: String(search || "").trim().slice(0, 120), kind, status,
        dimension: String(dimension || "").trim().slice(0, 80) || undefined,
      });
    },

    async createCandidate({ ownerUserId, input = {} }) {
      if (!Number.isSafeInteger(Number(ownerUserId)) || Number(ownerUserId) < 1) throw createClassificationError("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      const name = String(input.candidate_name || "").trim().slice(0, 120);
      if (!name) throw createClassificationError("Candidate name is required.", "CLASSIFICATION_CANDIDATE_NAME_REQUIRED");
      const key = String(input.candidate_key || name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")).trim().toLowerCase().slice(0, 120);
      if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(key)) throw createClassificationError("Candidate key must use lowercase letters, numbers and underscores.", "CLASSIFICATION_CANDIDATE_KEY_INVALID");
      const kind = input.candidate_kind || "TYPE";
      if (!["TYPE", "ATTRIBUTE", "CONTEXT_DIMENSION", "RELATIONSHIP"].includes(kind)) throw createClassificationError("Candidate kind is invalid.", "CLASSIFICATION_CANDIDATE_KIND_INVALID");
      const duplicate = await repository.findCandidateByKey(key, kind);
      if (duplicate) throw createClassificationError("A candidate with this key and kind already exists.", "CLASSIFICATION_CANDIDATE_DUPLICATE", 409);
      return repository.createCandidate({
        candidate_name: name, candidate_key: key,
        description: String(input.description || "").trim().slice(0, 2000),
        proposed_dimension_key: String(input.proposed_dimension_key || "").trim().slice(0, 80) || null,
        proposed_dimension_name: String(input.proposed_dimension_name || "").trim().slice(0, 120) || null,
        candidate_kind: kind, purpose: String(input.purpose || "").trim().slice(0, 1000),
        source: "MANUAL", review_status: "PENDING", submitted_by: ownerUserId,
        metadata_json: {},
      });
    },

    async detectCandidateOverlaps({ ownerUserId, id, limit = 20 }) {
      if (!Number.isSafeInteger(Number(ownerUserId)) || Number(ownerUserId) < 1) throw createClassificationError("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      const candidate = await repository.findCandidate(id);
      if (!candidate) throw createClassificationError("Candidate was not found.", "CLASSIFICATION_CANDIDATE_NOT_FOUND", 404);
      const pool = await repository.listCandidatesForComparison({ excludeId: id, limit: 2000 });
      const matches = findClassificationCandidateOverlaps(candidate, pool, { limit });
      return {
        candidate: candidate.get ? candidate.get({ plain: true }) : candidate,
        matches,
        scannedCandidates: pool.length,
        detectionMethod: "RULE_BASED_TEXT_AND_CURATED_CONCEPTS",
        automaticChanges: false,
      };
    },

    async reviewCandidate({ ownerUserId, id, input = {} }) {
      if (!Number.isSafeInteger(Number(ownerUserId)) || Number(ownerUserId) < 1) throw createClassificationError("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      const row = await repository.findCandidate(id);
      if (!row) throw createClassificationError("Candidate was not found.", "CLASSIFICATION_CANDIDATE_NOT_FOUND", 404);
      const action = String(input.action || "").toUpperCase();
      if (!["IN_REVIEW", "ACCEPTED", "MERGED", "REJECTED"].includes(action)) throw createClassificationError("Review action is invalid.", "CLASSIFICATION_CANDIDATE_ACTION_INVALID");
      const values = { review_status: action, reviewed_by: ownerUserId, review_notes: String(input.review_notes || "").trim().slice(0, 2000), reviewed_at: new Date() };
      if (action === "MERGED") {
        const targetId = Number(input.possible_duplicate_of);
        if (!Number.isSafeInteger(targetId) || targetId < 1 || targetId === Number(id)) throw createClassificationError("A valid different candidate ID is required to merge.", "CLASSIFICATION_CANDIDATE_MERGE_TARGET_REQUIRED");
        const target = await repository.findCandidate(targetId);
        if (!target) throw createClassificationError("Merge target candidate was not found.", "CLASSIFICATION_CANDIDATE_MERGE_TARGET_NOT_FOUND", 404);
        values.possible_duplicate_of = targetId;
      }
      if (input.overlap_notes !== undefined) values.overlap_notes = String(input.overlap_notes).trim().slice(0, 2000);
      if (input.proposed_type_key !== undefined) values.proposed_type_key = String(input.proposed_type_key).trim().toLowerCase().slice(0, 120) || null;
      return repository.updateCandidate(row, values);
    },

    async list({ type, ownerUserId, page = 1, limit = 50, search = "", status = "ACTIVE" }) {
      if (!Number.isSafeInteger(Number(ownerUserId)) || Number(ownerUserId) < 1) throw createClassificationError("Authentication is required.", "AUTHENTICATION_REQUIRED", 401);
      const safePage = Math.max(1, Number(page) || 1);
      const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
      if (!["ACTIVE", "ARCHIVED", "ALL"].includes(status)) throw createClassificationError("Status filter is invalid.", "CLASSIFICATION_STATUS_INVALID");
      return repository.list({ type, ownerUserId, page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit, search: String(search || "").trim().slice(0, 120), status });
    },

    async get({ type, id, ownerUserId }) {
      const row = await repository.findVisible({ type, id, ownerUserId });
      if (!row) throw createClassificationError("Classification record was not found.", "CLASSIFICATION_NOT_FOUND", 404);
      return row;
    },

    async create({ type, input, ownerUserId }) {
      const validation = validateClassificationInput(input);
      if (!validation.valid) throw createClassificationError(validation.message, validation.code);
      const values = { ...validation.value, visibility_scope: "PERSONAL", owner_user_id: ownerUserId, workspace_id: null, source: "MANUAL", created_by: ownerUserId, updated_by: ownerUserId, status: "ACTIVE", attributes_json: {} };
      if (values.parent_id !== undefined && values.parent_id !== null) {
        if (!await repository.findParent({ type, id: values.parent_id, ownerUserId })) throw createClassificationError("Parent record is not available in this classification.", "CLASSIFICATION_PARENT_NOT_FOUND", 404);
      }
      return repository.create({ type, values });
    },

    async update({ type, id, input, ownerUserId }) {
      const row = await repository.findVisible({ type, id, ownerUserId });
      if (!row || row.visibility_scope === "SYSTEM") throw createClassificationError("Only your personal classification records can be updated.", "CLASSIFICATION_NOT_EDITABLE", 404);
      const validation = validateClassificationInput(input, { partial: true });
      if (!validation.valid) throw createClassificationError(validation.message, validation.code);
      const values = { ...validation.value, updated_by: ownerUserId };
      if (values.parent_id !== undefined && values.parent_id !== null) {
        if (String(values.parent_id) === String(id)) throw createClassificationError("A record cannot be its own parent.", "CLASSIFICATION_PARENT_CYCLE");
        if (!await repository.findParent({ type, id: values.parent_id, ownerUserId })) throw createClassificationError("Parent record is not available in this classification.", "CLASSIFICATION_PARENT_NOT_FOUND", 404);
      }
      return repository.update({ type, row, values });
    },

    async archive({ type, id, ownerUserId }) {
      const row = await repository.findVisible({ type, id, ownerUserId });
      if (!row || row.visibility_scope === "SYSTEM") throw createClassificationError("Only your personal classification records can be archived.", "CLASSIFICATION_NOT_ARCHIVABLE", 404);
      return repository.update({ type, row, values: { status: "ARCHIVED", updated_by: ownerUserId } });
    },
  });
}
