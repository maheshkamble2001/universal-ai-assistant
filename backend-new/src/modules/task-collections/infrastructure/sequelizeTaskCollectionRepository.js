import { Op } from "sequelize";
import { createCollectionSlugBase } from "../domain/taskCollectionPolicy.js";

function plain(row) {
  return row?.get ? row.get({ plain: true }) : row;
}

export function createSequelizeTaskCollectionRepository({ TaskCollection } = {}) {
  if (!TaskCollection) throw new TypeError("A registered TaskCollection model is required.");

  return Object.freeze({
    async listOwned({ ownerUserId, limit = 20, offset = 0, search = "", status = "ACTIVE" } = {}) {
      const where = { owner_user_id: ownerUserId };
      if (status !== "ALL") where.status = status;
      if (search) where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
      const result = await TaskCollection.findAndCountAll({
        where,
        attributes: ["id", "name", "slug", "description", "owner_user_id", "workspace_id", "visibility", "source", "status", "created_at", "updated_at", "archived_at"],
        order: [["updated_at", "DESC"], ["id", "DESC"]],
        limit,
        offset,
      });
      return { count: Number(result.count), rows: result.rows.map(plain) };
    },

    async findOwnedById({ id, ownerUserId } = {}) {
      const row = await TaskCollection.findOne({
        where: { id, owner_user_id: ownerUserId },
        attributes: ["id", "name", "slug", "description", "owner_user_id", "workspace_id", "visibility", "source", "status", "created_at", "updated_at", "archived_at"],
      });
      return row ? plain(row) : null;
    },

    async create({ values, ownerUserId }) {
      const slugBase = createCollectionSlugBase(values.name);
      let slug = slugBase;
      let suffix = 1;
      while (await TaskCollection.findOne({ where: { slug }, attributes: ["id"] })) {
        slug = `${slugBase}-${suffix++}`;
      }
      const now = new Date().toISOString();
      const row = await TaskCollection.create({
        ...values,
        slug,
        owner_user_id: ownerUserId,
        workspace_id: null,
        created_at: now,
        updated_at: now,
        archived_at: null,
      });
      return plain(row);
    },

    async updateOwned({ id, ownerUserId, values }) {
      const row = await TaskCollection.findOne({ where: { id, owner_user_id: ownerUserId } });
      if (!row) return null;
      const updates = { ...values, updated_at: new Date().toISOString() };
      if (values.status === "ARCHIVED" && row.status !== "ARCHIVED") updates.archived_at = updates.updated_at;
      if (values.status === "ACTIVE" && row.status === "ARCHIVED") updates.archived_at = null;
      await row.update(updates);
      return plain(row);
    },

    async archiveOwned({ id, ownerUserId }) {
      return this.updateOwned({ id, ownerUserId, values: { status: "ARCHIVED" } });
    },
  });
}
