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
      const records = result.rows.map(plain);
      const ids = records.map((record) => record.id);
      if (ids.length === 0) return { count: Number(result.count), rows: [] };

      // Fetch reference metadata in batched queries, including active Task links.
      const [relationships, aliases, childRecords, taskLinks] = await Promise.all([
        models.relationships.findAll({
          where: { [Op.or]: [
            { source_type: type, source_id: { [Op.in]: ids } },
            { target_type: type, target_id: { [Op.in]: ids } },
          ] },
          attributes: ["source_type", "source_id", "target_type", "target_id"],
        }),
        models.aliases.findAll({
          where: { classification_type: type, classification_id: { [Op.in]: ids } },
          attributes: ["classification_id"],
        }),
        Model.findAll({
          where: { parent_id: { [Op.in]: ids } },
          attributes: ["parent_id"],
        }),
        models.taskClassificationLinks
          ? models.taskClassificationLinks.findAll({
              where: { classification_type: type, classification_id: { [Op.in]: ids }, archived_at: null },
              attributes: ["classification_id"],
            })
          : Promise.resolve([]),
      ]);
      const counts = new Map(ids.map((id) => [String(id), 0]));
      for (const link of relationships) {
        const source = plain(link);
        if (source.source_type === type && counts.has(String(source.source_id))) counts.set(String(source.source_id), counts.get(String(source.source_id)) + 1);
        if (source.target_type === type && counts.has(String(source.target_id))) counts.set(String(source.target_id), counts.get(String(source.target_id)) + 1);
      }
      for (const alias of aliases) {
        const id = String(plain(alias).classification_id);
        if (counts.has(id)) counts.set(id, counts.get(id) + 1);
      }
      for (const child of childRecords) {
        const id = String(plain(child).parent_id);
        if (counts.has(id)) counts.set(id, counts.get(id) + 1);
      }
      const taskLinkCounts = new Map(ids.map((id) => [String(id), 0]));
      for (const link of taskLinks) {
        const id = String(plain(link).classification_id);
        if (taskLinkCounts.has(id)) {
          taskLinkCounts.set(id, taskLinkCounts.get(id) + 1);
          counts.set(id, (counts.get(id) || 0) + 1);
        }
      }
      const rows = records.map((record) => {
        const referenceCount = counts.get(String(record.id)) || 0;
        return {
          ...record,
          task_link_count: taskLinkCounts.get(String(record.id)) || 0,
          reference_count: referenceCount,
          has_references: referenceCount > 0,
        };
      });
      return { count: Number(result.count), rows };
    },

    async listTaskLinksForClassification({ type, id, ownerUserId }) {
      const LinkModel = models.taskClassificationLinks;
      const TaskModel = models.tasks;
      if (!LinkModel || !TaskModel) return [];
      const links = await LinkModel.findAll({
        where: { classification_type: type, classification_id: id, archived_at: null },
        order: [["created_at", "DESC"], ["id", "DESC"]],
      });
      if (!links.length) return [];
      const linkRows = links.map(plain);
      const taskIds = [...new Set(linkRows.map((link) => link.task_id))];
      const tasks = await TaskModel.findAll({
        where: { id: { [Op.in]: taskIds }, owner_user_id: ownerUserId, archived_at: null },
        attributes: ["id", "title", "status", "collection_id", "domain_key"],
      });
      const taskMap = new Map(tasks.map((task) => {
        const row = plain(task);
        return [String(row.id), row];
      }));
      const collectionIds = [...new Set(tasks.map((task) => plain(task).collection_id).filter(Boolean))];
      const collections = models.taskCollections && collectionIds.length
        ? await models.taskCollections.findAll({
            where: { id: { [Op.in]: collectionIds }, owner_user_id: ownerUserId },
            attributes: ["id", "name", "slug"],
          })
        : [];
      const collectionMap = new Map(collections.map((collection) => {
        const row = plain(collection);
        return [String(row.id), row];
      }));
      return linkRows.flatMap((link) => {
        const task = taskMap.get(String(link.task_id));
        if (!task) return [];
        const collection = task.collection_id ? collectionMap.get(String(task.collection_id)) : null;
        return [{
          id: link.id,
          task_id: task.id,
          task_title: task.title,
          task_status: task.status,
          collection_id: task.collection_id ?? null,
          collection_name: collection?.name || (task.collection_id ? "Collection unavailable" : "Standalone Task"),
          relationship_type: link.relationship_type,
          linked_at: link.created_at,
          source: link.source,
        }];
      });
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
      const [relationships, aliases, childRecords, taskLinks] = await Promise.all([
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
        models.taskClassificationLinks
          ? models.taskClassificationLinks.findAll({
              where: { classification_type: type, classification_id: id, archived_at: null },
              attributes: ["id"],
            })
          : Promise.resolve([]),
      ]);
      return {
        relationshipCount: relationships.length,
        aliasCount: aliases.length,
        childRecordCount: childRecords.length,
        taskLinkCount: taskLinks.length,
        total: relationships.length + aliases.length + childRecords.length + taskLinks.length,
      };
    },

    async findVisibleByName({ type, name, ownerUserId }) {
      const Model = models[type];
      if (!Model) return null;
      return plain(await Model.findOne({
        where: { name: { [Op.iLike]: String(name || "").trim() }, status: "ACTIVE", [Op.or]: [
          { visibility_scope: "SYSTEM" },
          { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
        ] },
        attributes: ["id", "name"],
      }));
    },

    async createRelationshipIfMissing({ sourceType, sourceId, targetType, targetId, relationshipType, ownerUserId }) {
      if (!models[sourceType] || !models[targetType]) return { created: false, reason: "UNKNOWN_MANAGEMENT" };
      const [source, target] = await Promise.all([
        models[sourceType].findOne({ where: { id: sourceId, status: "ACTIVE", visibility_scope: "PERSONAL", owner_user_id: ownerUserId }, attributes: ["id"] }),
        models[targetType].findOne({ where: { id: targetId, status: "ACTIVE", [Op.or]: [
          { visibility_scope: "SYSTEM" }, { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
        ] }, attributes: ["id"] }),
      ]);
      if (!source || !target) return { created: false, reason: "RECORD_NOT_ACCESSIBLE" };
      const existing = await models.relationships.findOne({ where: {
        source_type: sourceType, source_id: sourceId, target_type: targetType, target_id: targetId, relationship_type: relationshipType,
      }, attributes: ["id"] });
      if (existing) return { created: false, reason: "ALREADY_EXISTS" };
      try {
        await models.relationships.create({
          source_type: sourceType, source_id: sourceId, target_type: targetType, target_id: targetId,
          relationship_type: relationshipType, source_origin: "AI", created_by: ownerUserId, created_at: new Date().toISOString(),
        });
        return { created: true };
      } catch (error) {
        // The database unique constraint is the final guard against concurrent duplicate inserts.
        if (error?.name === "SequelizeUniqueConstraintError" || error?.original?.code === "23505" || error?.parent?.code === "23505") {
          return { created: false, reason: "ALREADY_EXISTS" };
        }
        throw error;
      }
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
