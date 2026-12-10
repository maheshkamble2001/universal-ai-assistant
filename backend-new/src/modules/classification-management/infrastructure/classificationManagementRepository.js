function plain(row) {
  return row?.get ? row.get({ plain: true }) : row;
}

export function createClassificationManagementRepository({ Model } = {}) {
  if (!Model) throw new TypeError("Classification management registry model is required.");
  return Object.freeze({
    async list({ typeKey, status = "ALL", search = "" } = {}) {
      const { Op } = Model.sequelize.constructor;
      const where = {};
      if (typeKey) where.type_key = typeKey;
      if (status !== "ALL") where.status = status;
      if (search) where[Op.or] = [
        { display_name: { [Op.iLike]: `%${search}%` } },
        { management_key: { [Op.iLike]: `%${search}%` } },
        { definition: { [Op.iLike]: `%${search}%` } },
      ];
      const rows = await Model.findAll({ where, order: [["type_key", "ASC"], ["display_name", "ASC"]] });
      return rows.map(plain);
    },
    async findByKey(managementKey) {
      return plain(await Model.findOne({ where: { management_key: managementKey } }));
    },
    async createMany(records) {
      const sequelize = Model.sequelize;
      return sequelize.transaction(async (transaction) => {
        const rows = await Model.bulkCreate(records, { transaction, returning: true, validate: true });
        return rows.map(plain);
      });
    },
    async updateStatus(managementKey, status, actorId) {
      const row = await Model.findOne({ where: { management_key: managementKey } });
      if (!row) return null;
      await row.update({ status, updated_by: actorId, updated_at: new Date(), archived_at: status === "ARCHIVED" ? new Date() : null });
      return plain(row);
    },
  });
}
