import { Op } from "sequelize";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }

export function createClassificationTypeRegistryRepository({ Model, ValuesModel } = {}) {
  if (!Model || !ValuesModel) throw new TypeError("Classification type registry and value models are required.");
  return Object.freeze({
    async listValues({ typeKey, ownerUserId, search = "", status = "ACTIVE", limit = 50, offset = 0 }) {
      const where = { type_key: typeKey, [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] };
      if (status !== "ALL") where.status = status;
      if (search) where[Op.and] = [{ [Op.or]: [
        { name: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ] }];
      const result = await ValuesModel.findAndCountAll({ where, order: [["name", "ASC"], ["id", "ASC"]], limit, offset });
      return { count: Number(result.count), rows: result.rows.map(plain) };
    },
    findValue({ typeKey, id, ownerUserId }) {
      return ValuesModel.findOne({ where: { id, type_key: typeKey, [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] } });
    },
    async findParentValue({ typeKey, id, ownerUserId }) {
      const row = await ValuesModel.findOne({ where: { id, type_key: typeKey, status: "ACTIVE", [Op.or]: [
        { visibility_scope: "SYSTEM" },
        { visibility_scope: "PERSONAL", owner_user_id: ownerUserId },
      ] }, attributes: ["id"] });
      return plain(row);
    },
    async createValue({ typeKey, values }) {
      const base = values.slug;
      let slug = base, suffix = 1;
      const scope = { type_key: typeKey, visibility_scope: "PERSONAL", owner_user_id: values.owner_user_id };
      while (await ValuesModel.findOne({ where: { ...scope, slug }, attributes: ["id"] })) slug = `${base}-${suffix++}`;
      const now = new Date();
      return plain(await ValuesModel.create({ ...values, type_key: typeKey, slug, created_at: now, updated_at: now, archived_at: null }));
    },
    async updateValue({ row, values }) {
      const updates = { ...values, updated_at: new Date() };
      if (values.name) {
        const base = values.slug;
        let slug = base, suffix = 1;
        const scope = { type_key: row.type_key, visibility_scope: row.visibility_scope, owner_user_id: row.owner_user_id, id: { [Op.ne]: row.id } };
        while (await ValuesModel.findOne({ where: { ...scope, slug }, attributes: ["id"] })) slug = `${base}-${suffix++}`;
        updates.slug = slug;
      }
      if (values.status === "ARCHIVED") updates.archived_at = new Date();
      if (values.status === "ACTIVE") updates.archived_at = null;
      await row.update(updates);
      return plain(row);
    },
    async list({ search = "", status = "ALL", dimension, limit = 50, offset = 0 } = {}) {
      const where = { visibility_scope: "SYSTEM" };
      if (status !== "ALL") where.status = status;
      if (dimension) where.dimension_key = dimension;
      if (search) where[Op.or] = [
        { display_name: { [Op.iLike]: `%${search}%` } },
        { type_key: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
        { dimension_name: { [Op.iLike]: `%${search}%` } },
      ];
      const result = await Model.findAndCountAll({
        where, order: [["dimension_name", "ASC"], ["display_name", "ASC"], ["id", "ASC"]], limit, offset,
      });
      return { count: Number(result.count), rows: result.rows.map(plain) };
    },
    findById(id) { return Model.findOne({ where: { id, visibility_scope: "SYSTEM" } }); },
    findByKey(typeKey, excludeId = null) {
      const where = { type_key: typeKey, visibility_scope: "SYSTEM" };
      if (excludeId !== null) where.id = { [Op.ne]: excludeId };
      return Model.findOne({ where });
    },
    create(values) { return Model.create(values).then(plain); },
    async update(row, values) { await row.update({ ...values, updated_at: new Date() }); return plain(row); },
  });
}
