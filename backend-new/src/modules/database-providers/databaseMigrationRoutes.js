import express from "express";
import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { createNeonPostgresAdapter } from "./adapters/neonPostgresAdapter.js";
import { createPrismaPostgresAdapter } from "./adapters/prismaPostgresAdapter.js";
import { createAivenPostgresAdapter } from "./adapters/aivenPostgresAdapter.js";
import { createSupabasePostgresAdapter } from "./adapters/supabasePostgresAdapter.js";
import { recordAuditEvent } from "../admin/services/auditLogService.js";
import { inspectSqliteMigrationSchema, migrateSqliteToPostgres } from "./sqlitePostgresMigrationService.js";

const router = express.Router();

router.use(authMiddleware, (req, res, next) => {
  if (req.user?.isMasterAdmin !== true) return res.status(403).json({ success: false, message: "Only the Master Admin can manage database connections and schema." });
  return next();
});

const providers = {
  neon: { name: "Neon PostgreSQL", envKey: "NEON_DATABASE_URL", createAdapter: createNeonPostgresAdapter },
  "prisma-postgres": { name: "Prisma PostgreSQL", envKey: "PRISMA_DATABASE_URL", createAdapter: createPrismaPostgresAdapter },
  "aiven-postgres": { name: "Aiven PostgreSQL", envKey: "AIVEN_DATABASE_URL", createAdapter: createAivenPostgresAdapter },
  "supabase-postgres": { name: "Supabase PostgreSQL", envKey: "SUPABASE_DATABASE_URL", createAdapter: createSupabasePostgresAdapter },
};

function isValidIdentifier(value) {
  return typeof value === "string" && value.length > 0 && value.length <=  PostgreSQL_IDENTIFIER_LIMIT && !value.includes("\0");
}
const PostgreSQL_IDENTIFIER_LIMIT = 63;

function quoteSqliteIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

router.get("/connections", (req, res) => {
  const cloudConnections = Object.entries(providers).map(([id, provider]) => ({
    id,
    name: provider.name,
    engine: "POSTGRESQL",
    configured: Boolean(process.env[provider.envKey]?.trim()),
    canRead: true,
    canWrite: false,
  }));

  return res.status(200).json({
    success: true,
    data: [
      {
        id: "sqlite",
        name: "SQLite Backup",
        engine: "SQLITE",
        configured: true,
        role: "BACKUP_SOURCE_ONLY",
        canRead: true,
        canWrite: false,
      },
      ...cloudConnections,
    ],
  });
});

// Phase 1 is deliberately read-only: discover tables and columns without
// exposing connection strings or running user-supplied SQL.
router.get("/sqlite/schema", (req, res) => {
  try {
    const schema = inspectSqliteMigrationSchema();
    return res.status(200).json({ success: true, data: schema });
  } catch (error) {
    console.error("SQLite migration schema inspection failed:", error?.message || error);
    return res.status(500).json({ success: false, message: "Unable to inspect the complete SQLite schema." });
  }
});

router.post("/:providerId/migrate/sqlite", async (req, res, next) => {
  const { providerId } = req.params;
  const provider = providers[providerId];
  if (!provider) return res.status(404).json({ success: false, message: "Unknown destination database provider." });
  if (!process.env[provider.envKey]?.trim()) {
    return res.status(409).json({ success: false, message: "The destination database is not configured." });
  }

  let adapter;
  try {
    adapter = provider.createAdapter();
    const selectedTables = req.body?.selectedTables;
    const result = await migrateSqliteToPostgres(adapter, {
      batchSize: 250,
      selectedTables,
      onProgress: (progress) => console.info("[database-migration]", progress),
    });
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "DATABASE_SQLITE_TO_POSTGRES_MIGRATION",
      entityType: "DATABASE",
      entityId: providerId,
      outcome: "SUCCESS",
      metadata: { providerId, tableCount: result.tableCount, totalRows: result.totalRows, selectedTables },
    });
    return res.status(200).json({
      success: true,
      message: "SQLite schema and data migration completed and row counts verified.",
      data: { providerId, ...result },
    });
  } catch (error) {
    recordAuditEvent({
      actorUserId: req.user.id,
      action: "DATABASE_SQLITE_TO_POSTGRES_MIGRATION",
      entityType: "DATABASE",
      entityId: providerId,
      outcome: "FAILURE",
      metadata: { providerId, errorCode: error?.code || "MIGRATION_FAILED" },
    });
    if (["TABLE_SELECTION_REQUIRED", "INVALID_TABLE_SELECTION", "UNKNOWN_SOURCE_TABLE"].includes(error?.code)) {
      return res.status(400).json({
        success: false,
        message: error.code === "TABLE_SELECTION_REQUIRED"
          ? "Select at least one source table to migrate."
          : error.code === "UNKNOWN_SOURCE_TABLE"
            ? "One or more selected tables are not present in the SQLite source."
            : "The selected table list is invalid.",
        code: error.code,
        data: { details: error.details || [] },
      });
    }
    if ([
      "EXISTING_TABLE_SCHEMA_MISMATCH",
      "EXISTING_TABLE_ROW_COUNT_MISMATCH",
      "EXISTING_TABLE_PRIMARY_KEY_REQUIRED",
      "EXISTING_TABLE_PRIMARY_KEY_MISMATCH",
    ].includes(error?.code)) {
      return res.status(409).json({
        success: false,
        message: "An existing destination table does not safely match the SQLite source. It was preserved and no data was overwritten.",
        code: error.code,
        data: { details: error.details || {} },
      });
    }
    if (error?.code === "DESTINATION_NOT_EMPTY") {
      return res.status(409).json({
        success: false,
        message: "Destination public schema is not empty. Migration stopped without changing existing destination data.",
        data: { existingTables: error.details || [] },
      });
    }
    if (error?.code === "TRANSACTION_SUPPORT_REQUIRED") {
      return res.status(500).json({ success: false, message: "Destination adapter does not support safe transactional migration." });
    }
    if (error?.code === "UNSUPPORTED_SQLITE_FEATURES") {
      return res.status(422).json({
        success: false,
        message: "Migration stopped because some SQLite schema features are not yet supported. No destination changes were committed.",
        code: error.code,
        data: { unsupportedTables: error.details || [] },
      });
    }
    return res.status(500).json({
      success: false,
      message: "SQLite migration failed. The destination transaction was rolled back; existing destination data was not overwritten.",
      code: error?.code || "MIGRATION_FAILED",
      data: {
        phase: error?.migrationPhase || "PRECHECK",
        table: error?.migrationTable || null,
        databaseError: String(error?.message || "Unknown database error").slice(0, 500),
        constraint: error?.constraint || null,
        schema: error?.schema || null,
        detail: error?.detail ? String(error.detail).slice(0, 300) : null,
        hint: error?.hint ? String(error.hint).slice(0, 300) : null,
      },
    });
  } finally {
    await adapter?.close().catch(() => {});
  }
});

router.get("/:providerId/tables", async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 120).toLocaleLowerCase() : "";
  const { providerId } = req.params;

  if (providerId === "sqlite") {
    try {
      const tables = db.prepare(`
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
          AND name NOT LIKE 'sqlite_%'
        ORDER BY name
      `).all();

      const data = tables.map((table) => ({ schema: "main", name: table.name, sourceOnly: true }))
        .filter((table) => !search || table.name.toLocaleLowerCase().includes(search));
      return res.status(200).json({ success: true, data, meta: { total: tables.length, filtered: data.length, search } });
    } catch (error) {
      console.error("SQLite migration table discovery failed:", error?.message || error);
      return res.status(500).json({ success: false, message: "Unable to inspect SQLite backup tables." });
    }
  }

  const provider = providers[providerId];
  if (!provider) {
    return res.status(404).json({ success: false, message: "Unknown database provider." });
  }
  if (!process.env[provider.envKey]?.trim()) {
    return res.status(409).json({ success: false, message: "This database provider is not configured." });
  }

  let adapter;
  try {
    adapter = provider.createAdapter();
    const result = await adapter.query(`
      SELECT table_schema AS schema, table_name AS name
      FROM information_schema.tables
      WHERE table_type = 'BASE TABLE'
        AND table_schema NOT IN ('pg_catalog', 'information_schema')
      ORDER BY table_schema, table_name
    `);
    const rows = result.rows || [];
    const data = rows.filter((row) => !search || `${row.schema}.${row.name}`.toLocaleLowerCase().includes(search));
    return res.status(200).json({ success: true, data, meta: { total: rows.length, filtered: data.length, search } });
  } catch (error) {
    console.error(`Migration table discovery failed (${providerId}):`, error?.code || error?.message || error);
    return res.status(503).json({ success: false, message: "Unable to inspect this database. Check its connection status." });
  } finally {
    await adapter?.close().catch(() => {});
  }
});

router.get("/:providerId/tables/:schema/:table/columns", async (req, res) => {
  const { providerId } = req.params;
  const { schema, table } = req.params;

  if (!isValidIdentifier(schema) || !isValidIdentifier(table)) {
    return res.status(400).json({ success: false, message: "Invalid schema or table name." });
  }

  if (providerId === "sqlite") {
    if (schema !== "main") {
      return res.status(400).json({ success: false, message: "Only the SQLite main schema is supported." });
    }

    try {
      const exists = db.prepare(`
        SELECT 1 AS found FROM sqlite_master
        WHERE type = 'table' AND name = ?
      `).get(table);
      if (!exists) return res.status(404).json({ success: false, message: "Table not found." });

      const columns = db.prepare(`PRAGMA table_info(${quoteSqliteIdentifier(table)})`).all();
      return res.status(200).json({
        success: true,
        data: columns.map((column) => ({
          name: column.name,
          dataType: column.type || "BLOB",
          nullable: column.notnull !== 1,
          primaryKey: column.pk > 0,
          defaultValue: column.dflt_value,
        })),
      });
    } catch (error) {
      console.error("SQLite migration column discovery failed:", error?.message || error);
      return res.status(500).json({ success: false, message: "Unable to inspect SQLite table columns." });
    }
  }

  const provider = providers[providerId];
  if (!provider) return res.status(404).json({ success: false, message: "Unknown database provider." });
  if (!process.env[provider.envKey]?.trim()) {
    return res.status(409).json({ success: false, message: "This database provider is not configured." });
  }

  let adapter;
  try {
    adapter = provider.createAdapter();
    const result = await adapter.query(`
      SELECT c.column_name AS name,
             c.data_type AS "dataType",
             c.is_nullable = 'YES' AS nullable,
             c.column_default AS "defaultValue",
             CASE WHEN pk.column_name IS NULL THEN false ELSE true END AS "primaryKey"
      FROM information_schema.columns c
      LEFT JOIN (
        SELECT ku.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage ku
          ON tc.constraint_name = ku.constraint_name
         AND tc.table_schema = ku.table_schema
         AND tc.table_name = ku.table_name
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = $1
          AND tc.table_name = $2
      ) pk ON pk.column_name = c.column_name
      WHERE c.table_schema = $1 AND c.table_name = $2
      ORDER BY c.ordinal_position
    `, [schema, table]);

    if (!result.rows?.length) {
      return res.status(404).json({ success: false, message: "Table not found or has no visible columns." });
    }
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error(`Migration column discovery failed (${providerId}):`, error?.code || error?.message || error);
    return res.status(503).json({ success: false, message: "Unable to inspect table columns. Check database connectivity." });
  } finally {
    await adapter?.close().catch(() => {});
  }
});


const ALLOWED_COLUMN_TYPES = new Set([
  "TEXT", "VARCHAR(255)", "INTEGER", "BIGINT", "NUMERIC",
  "BOOLEAN", "DATE", "TIMESTAMP", "TIMESTAMPTZ", "UUID", "JSONB",
]);

function quotePostgresIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

function normalizeOperation(input) {
  const operation = input?.operation;
  const schema = input?.schema;
  const table = input?.table;

  if (!["CREATE_TABLE", "DELETE_TABLE", "TRUNCATE_TABLE"].includes(operation)) {
    return { error: "Unsupported table operation." };
  }
  if (!isValidIdentifier(schema) || !isValidIdentifier(table)) {
    return { error: "Schema and table names must be valid PostgreSQL identifiers (1–63 characters)." };
  }
  if (["pg_catalog", "information_schema"].includes(schema)) {
    return { error: "System schemas cannot be modified." };
  }

  let columns = [];
  if (operation === "CREATE_TABLE") {
    if (!Array.isArray(input.columns) || input.columns.length < 1 || input.columns.length > 50) {
      return { error: "Create Table requires between 1 and 50 column definitions." };
    }
    const names = new Set();
    for (const column of input.columns) {
      if (!column || !isValidIdentifier(column.name) || names.has(column.name)) {
        return { error: "Column names must be unique valid PostgreSQL identifiers." };
      }
      if (!ALLOWED_COLUMN_TYPES.has(column.dataType)) {
        return { error: `Unsupported data type for column ${column.name}.` };
      }
      if (column.nullable !== undefined && typeof column.nullable !== "boolean") {
        return { error: "Column nullable must be a boolean." };
      }
      if (column.primaryKey !== undefined && typeof column.primaryKey !== "boolean") {
        return { error: "Column primaryKey must be a boolean." };
      }
      names.add(column.name);
      columns.push({
        name: column.name,
        dataType: column.dataType,
        nullable: column.nullable !== false,
        primaryKey: column.primaryKey === true,
      });
    }
    if (columns.filter((column) => column.primaryKey).length > 1) {
      return { error: "Only one primary-key column is supported in this initial release." };
    }
  }
  return {
    operation,
    schema,
    table,
    columns,
    plan: {
      providerId: input.providerId,
      schema,
      table,
      operation,
      columns,
    },
  };
}

async function tableExists(adapter, schema, table) {
  const result = await adapter.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2 AND table_type = 'BASE TABLE'",
    [schema, table],
  );
  return result.rows.length > 0;
}


router.post("/:providerId/operations/execute", async (req, res, next) => {
  const { providerId } = req.params;
  if (providerId === "sqlite") {
    return res.status(403).json({ success: false, message: "SQLite Backup is a read-only migration source." });
  }

  const provider = providers[providerId];
  if (!provider) return res.status(404).json({ success: false, message: "Unknown database provider." });
  if (!process.env[provider.envKey]?.trim()) {
    return res.status(409).json({ success: false, message: "This database provider is not configured." });
  }

  const normalized = normalizeOperation({ ...req.body, providerId });
  if (normalized.error) {
    return res.status(400).json({ success: false, message: normalized.error });
  }
  let adapter;
  try {
    adapter = provider.createAdapter();
    const exists = await tableExists(adapter, normalized.schema, normalized.table);
    const qualifiedTable = `${quotePostgresIdentifier(normalized.schema)}.${quotePostgresIdentifier(normalized.table)}`;

    if (normalized.operation === "CREATE_TABLE") {
      if (exists) throw Object.assign(new Error("TABLE_ALREADY_EXISTS"), { code: "TABLE_ALREADY_EXISTS" });
      const definitions = normalized.columns.map((column) => {
        const parts = [
          quotePostgresIdentifier(column.name),
          column.dataType,
        ];
        if (!column.nullable) parts.push("NOT NULL");
        if (column.primaryKey) parts.push("PRIMARY KEY");
        return parts.join(" ");
      });
      await adapter.query(`CREATE TABLE ${qualifiedTable} (${definitions.join(", ")})`);
    } else {
      if (!exists) throw Object.assign(new Error("TABLE_NOT_FOUND"), { code: "TABLE_NOT_FOUND" });
      if (normalized.operation === "DELETE_TABLE") {
        await adapter.query(`DROP TABLE ${qualifiedTable} RESTRICT`);
      } else {
        await adapter.query(`TRUNCATE TABLE ${qualifiedTable} RESTRICT`);
      }
    }

    recordAuditEvent({
      actorUserId: req.user.id,
      action: `DATABASE_${normalized.operation}`,
      entityType: "DATABASE_TABLE",
      entityId: `${providerId}:${normalized.schema}.${normalized.table}`,
      outcome: "SUCCESS",
      metadata: { providerId, schema: normalized.schema, table: normalized.table, operation: normalized.operation },
    });

    return res.status(200).json({
      success: true,
      message: `${normalized.operation.replaceAll("_", " ")} completed successfully.`,
      data: { providerId, schema: normalized.schema, table: normalized.table, operation: normalized.operation },
    });
  } catch (error) {
    recordAuditEvent({
      actorUserId: req.user.id,
      action: `DATABASE_${normalized.operation}`,
      entityType: "DATABASE_TABLE",
      entityId: `${providerId}:${normalized.schema}.${normalized.table}`,
      outcome: "FAILURE",
      metadata: { providerId, schema: normalized.schema, table: normalized.table, operation: normalized.operation, errorCode: error?.code || "DATABASE_OPERATION_FAILED" },
    });
    if (["TABLE_ALREADY_EXISTS", "TABLE_NOT_FOUND"].includes(error?.code)) {
      return res.status(409).json({ success: false, message: error.code === "TABLE_ALREADY_EXISTS" ? "The destination table already exists." : "The selected table no longer exists." });
    }
    return next(error);
  } finally {
    await adapter?.close().catch(() => {});
  }
});


export default router;
