import express from "express";
import db from "../../config/database.js";
import authMiddleware from "../../middleware/authMiddleware.js";
import { requireMasterAdmin } from "../../middleware/requireMasterAdmin.js";
import { createNeonPostgresAdapter } from "./adapters/neonPostgresAdapter.js";
import { createPrismaPostgresAdapter } from "./adapters/prismaPostgresAdapter.js";
import { createAivenPostgresAdapter } from "./adapters/aivenPostgresAdapter.js";
import { createSupabasePostgresAdapter } from "./adapters/supabasePostgresAdapter.js";

const router = express.Router();

router.use(authMiddleware, requireMasterAdmin);

const providers = {
  neon: { name: "Neon PostgreSQL", envKey: "NEON_DATABASE_URL", createAdapter: createNeonPostgresAdapter },
  "prisma-postgres": { name: "Prisma PostgreSQL", envKey: "PRISMA_DATABASE_URL", createAdapter: createPrismaPostgresAdapter },
  "aiven-postgres": { name: "Aiven PostgreSQL", envKey: "AIVEN_DATABASE_URL", createAdapter: createAivenPostgresAdapter },
  "supabase-postgres": { name: "Supabase PostgreSQL", envKey: "SUPABASE_DATABASE_URL", createAdapter: createSupabasePostgresAdapter },
};

function isValidIdentifier(value) {
  return typeof value === "string" && value.length > 0 && value.length <=  PostgreSQL_IDENTIFIER_LIMIT && !value.includes("\\0");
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
router.get("/:providerId/tables", async (req, res) => {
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

      return res.status(200).json({
        success: true,
        data: tables.map((table) => ({
          schema: "main",
          name: table.name,
          sourceOnly: true,
        })),
      });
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
    return res.status(200).json({ success: true, data: result.rows || [] });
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

export default router;
