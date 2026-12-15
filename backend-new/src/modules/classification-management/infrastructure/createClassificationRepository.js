import { Op } from "sequelize";

function plain(row) {
  return row?.get ? row.get({ plain: true }) : row;
}

export function createClassificationRepository({ models } = {}) {
  if (!models || typeof models !== "object") throw new TypeError("Classification models are required.");

  return Object.freeze({
    async listCandidates({ search = "", kind, status = "PENDING", dimension, limit = 50, offset = 0 }) {
      const where = {};
      if (status !== "ALL") where.review_status = status;
      if (kind) where.candidate_kind = kind;
      if (dimension) where.proposed_dimension_key = dimension;
      if (search) where[Op.or] = [
        { candidate_name: { [Op.iLike]: `%${search}%` } },
        { candidate_key: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
      const result = await models.typeCandidates.findAndCountAll({
        where, order: [["proposed_dimension_key", "ASC"], ["candidate_name", "ASC"], ["id", "ASC"]],
        limit, offset,
      });
      return { count: Number(result.count), rows: result.rows.map(plain) };
    },

    async listCandidatesForGrouping({ status = "ALL", kind, limit = 2000 } = {}) {
      const where = {};
      if (status !== "ALL") where.review_status = status;
      if (kind) where.candidate_kind = kind;
      const rows = await models.typeCandidates.findAll({
        where,
        attributes: ["id", "candidate_name", "candidate_key", "description", "candidate_kind", "proposed_dimension_key", "proposed_dimension_name", "review_status", "source"],
        order: [["proposed_dimension_key", "ASC"], ["candidate_kind", "ASC"], ["candidate_name", "ASC"], ["id", "ASC"]],
        limit: Math.min(2000, Math.max(1, Number(limit) || 2000)),
      });
      return rows.map(plain);
    },

    async listCandidatesForComparison({ excludeId, limit = 2000 } = {}) {
      return (await models.typeCandidates.findAll({
        where: {
          id: { [Op.ne]: excludeId },
          review_status: { [Op.in]: ["PENDING", "IN_REVIEW", "ACCEPTED"] },
        },
        attributes: ["id", "candidate_name", "candidate_key", "description", "candidate_kind", "proposed_dimension_key"],
        order: [["id", "ASC"]],
        limit: Math.min(2000, Math.max(1, Number(limit) || 2000)),
      })).map(plain);
    },

    async findCandidate(id) {
      return models.typeCandidates.findByPk(id);
    },

    async findCandidateByKey(candidateKey, candidateKind) {
      return models.typeCandidates.findOne({ where: { candidate_key: candidateKey, candidate_kind: candidateKind } });
    },

    async createCandidate(values) {
      return plain(await models.typeCandidates.create(values));
    },

    async updateCandidate(row, values) {
      await row.update({ ...values, updated_at: new Date() });
      return plain(row);
    },

    async list({ type, ownerUserId, search = "", status = "ACTIVE", limit = 50, offset = 0 }) {
      const Model = models[type];
      const where = { [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] };
      if (status !== "ALL") where.status = status;
      if (search) where[Op.and] = [{ [Op.or]: [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ] }];
      const result = await Model.findAndCountAll({ where, order: [["name", "ASC"], ["id", "ASC"]], limit, offset });
      const rows = await Promise.all(result.rows.map(async (row) => {
        const record = plain(row);
        const references = await this.findReferences({ type, id: record.id });
        return { ...record, reference_count: references.total, has_references: references.total > 0 };
      }));
      return { count: Number(result.count), rows };
    },

    async findVisible({ type, id, ownerUserId }) {
      const row = await models[type].findOne({ where: { id, [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] } });
      return row;
    },

    async findReferences({ type, id }) {
      const Model = models[type];
      if (!Model) throw new TypeError("Unknown classification record type.");
      const [relationships, aliases, childRecords] = await Promise.all([
        models.relationships.findAll({
          where: {
            [Op.or]: [
              { source_type: type, source_id: id },
              { target_type: type, target_id: id },
            ],
          },
          attributes: ["id"],
        }),
        models.aliases.findAll({
          where: { classification_type: type, classification_id: id },
          attributes: ["id"],
        }),
        Model.findAll({
          where: { parent_id: id },
          attributes: ["id"],
        }),
      ]);
      return {
        relationshipCount: relationships.length,
        aliasCount: aliases.length,
        childRecordCount: childRecords.length,
        total: relationships.length + aliases.length + childRecords.length,
      };
    },

    async findDuplicate({ type, name, ownerUserId, excludeId }) {
      const where = {
        [Op.and]: [
          { name: { [Op.iLike]: String(name || "").trim() } },
          { [Op.or]: [
            { visibility_scope: "SYSTEM" },
            { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
          ] },
        ],
      };
      if (excludeId !== undefined && excludeId !== null) where.id = { [Op.ne]: excludeId };
      return plain(await models[type].findOne({ where, attributes: ["id", "name"] }));
    },

    async findParent({ type, id, ownerUserId }) {
      const row = await models[type].findOne({ where: { id, status: "ACTIVE", [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] }, attributes: ["id", "parent_id"] });
      return plain(row);
    },

    async create({ type, values }) {
      const Model = models[type];
      const base = values.slug;
      let slug = base;
      let suffix = 1;
      const scope = { visibility_scope: "PERSONAL", owner_user_id: values.owner_user_id };
      while (await Model.findOne({ where: { ...scope, slug }, attributes: ["id"] })) slug = `${base}-${suffix++}`;
      const now = new Date().toISOString();
      const row = await Model.create({ ...values, slug, created_at: now, updated_at: now, archived_at: null });
      return plain(row);
    },

    async update({ type, row, values }) {
      const now = new Date().toISOString();
      const updates = { ...values, updated_at: now };
      if (values.name) {
        const base = values.slug;
        let slug = base;
        let suffix = 1;
        const scope = { visibility_scope: row.visibility_scope, owner_user_id: row.owner_user_id };
        while (await models[type].findOne({ where: { ...scope, slug, id: { [Op.ne]: row.id } }, attributes: ["id"] })) slug = `${base}-${suffix++}`;
        updates.slug = slug;
      }
      if (values.status === "ARCHIVED") updates.archived_at = now;
      if (values.status === "ACTIVE") updates.archived_at = null;
      await row.update(updates);
      return plain(row);
    },
  });
}
