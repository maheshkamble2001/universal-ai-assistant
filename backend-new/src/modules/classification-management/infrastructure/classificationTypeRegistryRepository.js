import { Op } from "sequelize";

function plain(row) { return row?.get ? row.get({ plain: true }) : row; }

export function createClassificationTypeRegistryRepository({ Model } = {}) {
  if (!Model) throw new TypeError("Classification type registry model is required.");
  return Object.freeze({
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
