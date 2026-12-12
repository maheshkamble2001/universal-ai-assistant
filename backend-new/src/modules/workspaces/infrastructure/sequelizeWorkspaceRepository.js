import { Op } from "sequelize";
import { randomInt, randomUUID } from "node:crypto";
export function createSequelizeWorkspaceRepository({ sequelize, Workspace, WorkspaceMember, User, databaseRuntime = null, sqliteConnection = null, primaryDatabase = "neon" } = {}) {
  if (!sequelize || !Workspace || !WorkspaceMember || !User) throw new TypeError("Sequelize and registered Workspace, WorkspaceMember and User models are required.");
  const isOffline = (error) => ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "DATABASE_UNAVAILABLE"].includes(error?.original?.code || error?.parent?.code || error?.code);
  return Object.freeze({
    async list({ limit = 10, offset = 0, search = "" } = {}) {
      const cleanSearch = typeof search === "string" ? search.trim().slice(0, 100) : "";
      const where = {};
      if (cleanSearch) where[Op.or] = [
        { name: { [Op.iLike]: `%${cleanSearch}%` } },
        { slug: { [Op.iLike]: `%${cleanSearch}%` } },
        { "$owner.full_name$": { [Op.iLike]: `%${cleanSearch}%` } },
        { "$owner.email$": { [Op.iLike]: `%${cleanSearch}%` } },
      ];
      try {
        const result = await Workspace.findAndCountAll({
          where, attributes: ["id", "name", "slug", "owner_user_id", "created_at", "updated_at"],
          include: [{ model: User, as: "owner", attributes: ["full_name", "email"], required: false }],
          distinct: true, order: [["id", "DESC"]], limit, offset,
        });
        const rows = await Promise.all(result.rows.map(async row => {
          const item = row.get ? row.get({ plain: true }) : row;
          return {
            id: item.id, name: item.name, slug: item.slug, owner_user_id: item.owner_user_id,
            owner_name: item.owner?.full_name ?? null, owner_email: item.owner?.email ?? null,
            member_count: await WorkspaceMember.count({ where: { workspace_id: item.id } }),
            created_at: item.created_at, updated_at: item.updated_at,
          };
        }));
        return { count: Number(result.count), rows };
      } catch (error) {
        if (!sqliteConnection || !isOffline(error)) throw error;
        const pattern = "%" + cleanSearch + "%";
        const filter = cleanSearch
          ? " WHERE lower(w.name) LIKE lower(?) OR lower(w.slug) LIKE lower(?) OR lower(COALESCE(u.full_name, '')) LIKE lower(?) OR lower(COALESCE(u.email, '')) LIKE lower(?)"
          : "";
        const params = cleanSearch ? [pattern, pattern, pattern, pattern] : [];
        const count = sqliteConnection.prepare("SELECT COUNT(*) AS count FROM workspaces w LEFT JOIN users u ON u.id = w.owner_user_id" + filter).get(...params).count;
        const rows = sqliteConnection.prepare(`
          SELECT w.id, w.name, w.slug, w.owner_user_id, u.full_name AS owner_name, u.email AS owner_email,
            (SELECT COUNT(*) FROM workspace_members wm WHERE wm.workspace_id = w.id) AS member_count,
            w.created_at, w.updated_at
          FROM workspaces w LEFT JOIN users u ON u.id = w.owner_user_id
          ${filter} ORDER BY w.id DESC LIMIT ? OFFSET ?
        `).all(...params, Math.min(100, Math.max(1, Number(limit) || 10)), Math.max(0, Number(offset) || 0));
        return { count: Number(count), rows };
      }
    },
    async create({ name, ownerUserId }) {
      const slugBase = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "workspace";
      const now = new Date().toISOString();
      const buildResult = (workspace, owner, memberCount = 1) => ({
        id: workspace.id, name: workspace.name, slug: workspace.slug, owner_user_id: workspace.owner_user_id,
        owner_name: owner?.full_name ?? null, owner_email: owner?.email ?? null,
        member_count: memberCount, created_at: workspace.created_at, updated_at: workspace.updated_at,
      });
      if (!databaseRuntime || !sqliteConnection) {
        return sequelize.transaction(async transaction => {
          let slug = slugBase, suffix = 1;
          while (await Workspace.findOne({ where: { slug }, attributes: ["id"], transaction })) slug = `${slugBase}-${suffix++}`;
          const workspace = await Workspace.create({ name, slug, owner_user_id: ownerUserId, created_at: now, updated_at: now }, { transaction });
          await WorkspaceMember.create({ workspace_id: workspace.id, user_id: ownerUserId, membership_role: "OWNER", created_at: now }, { transaction });
          const created = await Workspace.findByPk(workspace.id, {
            attributes: ["id", "name", "slug", "owner_user_id", "created_at", "updated_at"],
            include: [{ model: User, as: "owner", attributes: ["full_name", "email"], required: false }],
            transaction,
          });
          const item = created.get ? created.get({ plain: true }) : created;
          return buildResult(item, item.owner, await WorkspaceMember.count({ where: { workspace_id: item.id }, transaction }));
        });
      }

      let fallbackId = -randomInt(1, 2147483647);
      while (sqliteConnection.prepare("SELECT 1 FROM workspaces WHERE id = ?").get(fallbackId)) fallbackId = -randomInt(1, 2147483647);
      const fallbackSlug = `${slugBase}-offline-${randomUUID().slice(0, 8)}`;
      const fallbackWorkspace = { id: fallbackId, name, slug: fallbackSlug, owner_user_id: ownerUserId, created_at: now, updated_at: now };
      const fallbackMember = { workspace_id: fallbackId, user_id: ownerUserId, membership_role: "OWNER", created_at: now };
      const result = await databaseRuntime.executeWriteWithBackup({
        primaryDatabase, operation: "create-workspace-with-owner", writeOperation: "INSERT",
        tableName: "workspaces", recordKey: "workspace:" + fallbackId,
        idempotencyKey: "workspace:create:" + fallbackId,
        payload: { __sqliteBatch: true, records: [
          { tableName: "workspaces", record: fallbackWorkspace },
          { tableName: "workspace_members", record: fallbackMember },
        ] },
        resolveJournalPayload: (data) => ({
          __sqliteBatch: true,
          records: data?.records?.length ? data.records : [
            { tableName: "workspaces", record: fallbackWorkspace },
            { tableName: "workspace_members", record: fallbackMember },
          ],
        }),
        executePrimary: async () => sequelize.transaction(async transaction => {
          let slug = slugBase, suffix = 1;
          while (await Workspace.findOne({ where: { slug }, attributes: ["id"], transaction })) slug = `${slugBase}-${suffix++}`;
          const workspace = await Workspace.create({ name, slug, owner_user_id: ownerUserId, created_at: now, updated_at: now }, { transaction });
          await WorkspaceMember.create({ workspace_id: workspace.id, user_id: ownerUserId, membership_role: "OWNER", created_at: now }, { transaction });
          const owner = await User.findByPk(ownerUserId, { attributes: ["full_name", "email"], raw: true, transaction });
          const item = workspace.get ? workspace.get({ plain: true }) : workspace;
          return {
            result: await buildResult(item, owner, 1),
            records: [
              { tableName: "workspaces", record: item },
              { tableName: "workspace_members", record: { workspace_id: item.id, user_id: ownerUserId, membership_role: "OWNER", created_at: now } },
            ],
          };
        }),
        executeSqliteFallback: () => sqliteConnection.transaction(() => {
          sqliteConnection.prepare("INSERT INTO workspaces (id, name, slug, owner_user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
            .run(fallbackWorkspace.id, fallbackWorkspace.name, fallbackWorkspace.slug, fallbackWorkspace.owner_user_id, fallbackWorkspace.created_at, fallbackWorkspace.updated_at);
          sqliteConnection.prepare("INSERT INTO workspace_members (workspace_id, user_id, membership_role, created_at) VALUES (?, ?, ?, ?)")
            .run(fallbackMember.workspace_id, fallbackMember.user_id, fallbackMember.membership_role, fallbackMember.created_at);
          const owner = sqliteConnection.prepare("SELECT full_name, email FROM users WHERE id = ?").get(ownerUserId);
          return { result: buildResult(fallbackWorkspace, owner, 1), records: [
            { tableName: "workspaces", record: fallbackWorkspace },
            { tableName: "workspace_members", record: fallbackMember },
          ] };
        })(),
        mirror: (data) => (data?.records || []).map((item) => ({
          tableName: item.tableName, record: item.record, ownerUserId,
        })),
      });
      return result.data.result;
    },
  });
}
