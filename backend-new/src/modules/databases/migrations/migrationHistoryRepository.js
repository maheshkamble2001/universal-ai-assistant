import { randomUUID } from "node:crypto";

const TABLE = '"public"."database_migration_history"';

function parseJson(value) {
  if (value == null) return null;
  if (typeof value === "object") return value;
  try { return JSON.parse(value); } catch { return null; }
}

export function createMigrationHistoryRepository({ sequelize } = {}) {
  if (!sequelize || typeof sequelize.query !== "function") {
    throw new TypeError("A Supabase Sequelize instance is required for migration history.");
  }

  let readyPromise;
  async function ensureSchema() {
    if (!readyPromise) {
      readyPromise = sequelize.query(`
        CREATE TABLE IF NOT EXISTS ${TABLE} (
          id UUID PRIMARY KEY,
          plan_id VARCHAR(64) NOT NULL,
          plan_hash CHAR(64) NOT NULL,
          source_id VARCHAR(32) NOT NULL,
          target_id VARCHAR(32) NOT NULL,
          status VARCHAR(16) NOT NULL CHECK (status IN ('RUNNING','SUCCEEDED','FAILED','CANCELLED')),
          actor_id VARCHAR(128),
          selected_tables JSONB NOT NULL DEFAULT '[]'::jsonb,
          summary JSONB,
          report JSONB,
          error_code VARCHAR(128),
          error_message TEXT,
          started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          completed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_database_migration_history_started
          ON ${TABLE} (started_at DESC);
        CREATE INDEX IF NOT EXISTS idx_database_migration_history_status
          ON ${TABLE} (status, started_at DESC);
        CREATE INDEX IF NOT EXISTS idx_database_migration_history_source_target
          ON ${TABLE} (source_id, target_id, started_at DESC);
      `);
    }
    return readyPromise;
  }

  async function create({ plan, actorId = null } = {}) {
    await ensureSchema();
    const id = randomUUID();
    const selectedTables = Array.isArray(plan?.orderedTables) ? plan.orderedTables : [];
    const summary = plan?.summary || {};
    await sequelize.query(`
      INSERT INTO ${TABLE}
        (id, plan_id, plan_hash, source_id, target_id, status, actor_id, selected_tables, summary)
      VALUES
        (:id, :planId, :planHash, :sourceId, :targetId, 'RUNNING', :actorId,
         CAST(:selectedTables AS jsonb), CAST(:summary AS jsonb))
    `, { replacements: {
      id, planId: plan.planId, planHash: plan.planHash,
      sourceId: plan.source.id, targetId: plan.target.id,
      actorId: actorId == null ? null : String(actorId),
      selectedTables: JSON.stringify(selectedTables),
      summary: JSON.stringify(summary),
    }});
    return { id };
  }

  async function complete(id, { status, report = null, errorCode = null, errorMessage = null } = {}) {
    await ensureSchema();
    const safeStatus = ["SUCCEEDED", "FAILED", "CANCELLED"].includes(status) ? status : "FAILED";
    await sequelize.query(`
      UPDATE ${TABLE}
      SET status = :status, report = CAST(:report AS jsonb),
          error_code = :errorCode, error_message = :errorMessage,
          completed_at = NOW()
      WHERE id = :id
    `, { replacements: {
      id, status: safeStatus, report: report == null ? null : JSON.stringify(report),
      errorCode: errorCode == null ? null : String(errorCode).slice(0, 128),
      errorMessage: errorMessage == null ? null : String(errorMessage).slice(0, 4000),
    }});
  }

  async function list({ page = 1, limit = 20, filters = {} } = {}) {
    await ensureSchema();
    const conditions = [];
    const replacements = { limit, offset: (page - 1) * limit };
    if (["RUNNING", "SUCCEEDED", "FAILED", "CANCELLED"].includes(filters.status)) {
      conditions.push("status = :status"); replacements.status = filters.status;
    }
    if (["neon", "prisma", "supabase"].includes(filters.sourceId)) {
      conditions.push("source_id = :sourceId"); replacements.sourceId = filters.sourceId;
    }
    if (["neon", "prisma", "supabase"].includes(filters.targetId)) {
      conditions.push("target_id = :targetId"); replacements.targetId = filters.targetId;
    }
    const search = String(filters.search || "").trim().slice(0, 100);
    if (search) {
      conditions.push("(plan_id ILIKE :search OR source_id ILIKE :search OR target_id ILIKE :search OR error_code ILIKE :search)");
      replacements.search = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    }
    const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
    const [countRows] = await sequelize.query(`SELECT COUNT(*)::int AS total FROM ${TABLE}${where}`, { replacements });
    const [rows] = await sequelize.query(`
      SELECT id, plan_id AS "planId", plan_hash AS "planHash",
        source_id AS "sourceId", target_id AS "targetId", status,
        actor_id AS "actorId", selected_tables AS "selectedTables",
        summary, error_code AS "errorCode", error_message AS "errorMessage",
        started_at AS "startedAt", completed_at AS "completedAt", created_at AS "createdAt"
      FROM ${TABLE}${where}
      ORDER BY started_at DESC
      LIMIT :limit OFFSET :offset
    `, { replacements });
    return {
      items: rows.map(row => ({ ...row, selectedTables: parseJson(row.selectedTables), summary: parseJson(row.summary) })),
      pagination: { page, limit, total: Number(countRows?.[0]?.total || 0), totalPages: Math.ceil(Number(countRows?.[0]?.total || 0) / limit) },
    };
  }

  async function get(id) {
    await ensureSchema();
    const [rows] = await sequelize.query(`
      SELECT id, plan_id AS "planId", plan_hash AS "planHash",
        source_id AS "sourceId", target_id AS "targetId", status,
        actor_id AS "actorId", selected_tables AS "selectedTables",
        summary, report, error_code AS "errorCode", error_message AS "errorMessage",
        started_at AS "startedAt", completed_at AS "completedAt", created_at AS "createdAt"
      FROM ${TABLE} WHERE id = :id LIMIT 1
    `, { replacements: { id } });
    const row = rows?.[0];
    return row ? {
      ...row,
      selectedTables: parseJson(row.selectedTables),
      summary: parseJson(row.summary),
      report: parseJson(row.report),
    } : null;
  }

  return Object.freeze({ ensureSchema, create, complete, list, get });
}
