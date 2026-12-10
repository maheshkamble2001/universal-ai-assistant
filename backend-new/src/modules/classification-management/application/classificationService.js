import { createClassificationError, validateClassificationInput, createClassificationSlug } from "../domain/classificationPolicy.js";

export function createClassificationService({ repository } = {}) {
  if (!repository) throw new TypeError("A classification repository is required.");

  return Object.freeze({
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
