const SECRET_KEY = /password|secret|token|authorization|api.?key|credential|cookie/i;
function safeJson(value, depth = 0, fieldName = "") {
  if (depth > 4) return "[TRUNCATED]";
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => safeJson(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).slice(0, 60).map(([key, item]) => [
      key, SECRET_KEY.test(key) ? "[REDACTED]" : safeJson(item, depth + 1, key),
    ]));
  }
  if (typeof value === "string") {
    const redacted = value
      .replace(/(Bearer\s+)[A-Za-z0-9._~+\\/-]+=*/gi, "$1[REDACTED]")
      .replace(/\b(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9_]{20,})\b/g, "[REDACTED_SECRET]")
      .replace(/((?:api[_-]?key|password|secret|access[_-]?token)\s*[:=]\s*)[^\s,;]+/gi, "$1[REDACTED]");
    const maxLength = fieldName === "prompt" || fieldName === "response" ? 20000 : 1200;
    return redacted.length > maxLength ? `${redacted.slice(0, maxLength)}…[TRUNCATED]` : redacted;
  }
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  return String(value);
}
function toPlain(record) { return record?.get ? record.get({ plain: true }) : record; }

export function createActivityManagementService({ AuditLog, User, Role, logger = console } = {}) {
  if (!AuditLog) throw new TypeError("The existing AuditLog model is required.");
  async function record(event = {}) {
    try {
      const metadata = safeJson({
        actorType: event.actorType || (event.actorUserId ? "USER" : "SYSTEM"),
        module: event.module || "PLATFORM",
        requestId: event.requestId || null,
        method: event.method || null,
        path: event.path || null,
        statusCode: event.statusCode ?? null,
        durationMs: event.durationMs ?? null,
        ip: event.ip || null,
        userAgent: event.userAgent || null,
        details: event.details || {},
      });
      return await AuditLog.create({
        actor_user_id: Number.isSafeInteger(Number(event.actorUserId)) && Number(event.actorUserId) > 0 ? Number(event.actorUserId) : null,
        action: String(event.action || "activity.recorded").slice(0, 180),
        entity_type: String(event.entityType || "system").slice(0, 100),
        entity_id: event.entityId == null ? null : String(event.entityId).slice(0, 180),
        outcome: String(event.outcome || "SUCCESS").slice(0, 40),
        metadata_json: JSON.stringify(metadata),
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      logger?.warn?.("activity.audit.write_failed", { code: error?.code || "AUDIT_WRITE_FAILED", message: error?.message });
      return null;
    }
  }

  function middleware(req, res, next) {
    const startedAt = Date.now();
    const path = String(req.originalUrl || req.url || "").split("?")[0];
    // This audit stream is dedicated to Chat AI only; unrelated application APIs are excluded.
    if (!/^\/(?:api\/)?ai(?:\/(?:chat|conversations|profiles|utilities|status|progress)(?:\/|$)|$)/i.test(path)) return next();
    let recorded = false;
    res.once("finish", () => {
      if (recorded) return;
      recorded = true;
      const userId = Number(req.auth?.userId || req.user?.id || 0);
      const method = String(req.method || "GET").toUpperCase();
      const moduleName = "AI";
      void record({
        actorUserId: userId || null,
        actorType: userId ? "USER" : "ANONYMOUS",
        action: `api.${method.toLowerCase()}`,
        entityType: "api_request",
        outcome: res.statusCode >= 400 ? "FAILURE" : "SUCCESS",
        module: moduleName,
        requestId: req.id || req.requestId || req.headers["x-request-id"] || null,
        method,
        path,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
        ip: req.ip,
        userAgent: req.get?.("user-agent") || null,
        details: { queryKeys: Object.keys(req.query || {}).slice(0, 30), bodyKeys: Object.keys(req.body || {}).slice(0, 40) },
      });
    });
    next();
  }

  async function list({ limit = 50, offset = 0, search = "", actorType = "", module = "", outcome = "" } = {}) {
    const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
    const safeOffset = Math.max(0, Number.parseInt(offset, 10) || 0);
    const where = {};
    if (outcome) where.outcome = outcome;
    const filteredModule = Boolean(module);
    const queryResult = filteredModule
      ? { rows: await AuditLog.findAll({ where, order: [["created_at", "DESC"], ["id", "DESC"]], limit: 5000 }), count: null }
      : await AuditLog.findAndCountAll({ where, order: [["created_at", "DESC"], ["id", "DESC"]], limit: safeLimit, offset: safeOffset });
    const { rows } = queryResult;
    const count = queryResult.count;
    const userIds = [...new Set(rows.map((row) => Number(toPlain(row).actor_user_id)).filter((id) => Number.isSafeInteger(id) && id > 0))];
    const users = User && userIds.length ? await User.findAll({ where: { id: userIds }, attributes: ["id", "full_name", "email", "role_id"] }) : [];
    const roles = Role ? await Role.findAll({ attributes: ["id", "name"] }) : [];
    const userMap = new Map(users.map((row) => { const value = toPlain(row); return [Number(value.id), value]; }));
    const roleMap = new Map(roles.map((row) => { const value = toPlain(row); return [Number(value.id), value.name]; }));
    const needle = String(search || "").trim().toLowerCase();
    const items = rows.map((row) => {
      const value = toPlain(row);
      let metadata = {};
      try { metadata = JSON.parse(value.metadata_json || "{}"); } catch {}
      const user = userMap.get(Number(value.actor_user_id));
      return {
        id: value.id, action: value.action, entityType: value.entity_type, entityId: value.entity_id,
        outcome: value.outcome, createdAt: value.created_at, metadata,
        actor: user ? { type: metadata.actorType || "USER", id: user.id, name: user.full_name, email: user.email, role: roleMap.get(Number(user.role_id)) || "Unknown" } : { type: metadata.actorType || "SYSTEM", id: null, name: metadata.actorType || "System", email: null, role: null },
      };
    }).filter((item) => !actorType || String(item.actor.type).toUpperCase() === actorType.toUpperCase())
      .filter((item) => {
        if (!module) return true;
        if (String(item.metadata.module || "").toLowerCase() !== module.toLowerCase()) return false;
        if (module.toUpperCase() !== "AI") return true;
        const action = String(item.action || "");
        if (action.startsWith("ai.chat.") || action.startsWith("ai.provider.")) return true;
        const path = String(item.metadata.path || "");
        return action.startsWith("api.") && /^\/(?:api\/)?ai(?:\/(?:chat|conversations|profiles|utilities|status|progress)(?:\/|$)|$)/i.test(path);
      })
      .filter((item) => !needle || [item.action, item.entityType, item.outcome, item.actor.name, item.actor.email, item.metadata.module, item.metadata.path].some((v) => String(v || "").toLowerCase().includes(needle)));
    const total = filteredModule ? items.length : count;
    const pageItems = filteredModule ? items.slice(safeOffset, safeOffset + safeLimit) : items;
    return { items: pageItems, total, limit: safeLimit, offset: safeOffset };
  }

  return Object.freeze({ record, middleware, list });
}
