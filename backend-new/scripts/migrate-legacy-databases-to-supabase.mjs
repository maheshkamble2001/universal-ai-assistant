import "dotenv/config";
import { config as loadDotEnv } from "dotenv";
import { Client } from "pg";

const environment = process.env.NODE_ENV || "development";
if (environment === "development") loadDotEnv({ path: ".env.development", override: true });
if (environment === "production") loadDotEnv({ path: ".env.production", override: true });

const apply = process.argv.includes("--apply");
const targetUrl = String(process.env.SUPABASE_DATABASE_URL || "").trim();
const sources = [
  { id: "neon", url: String(process.env.NEON_DATABASE_URL || "").trim() },
  { id: "prisma", url: String(process.env.PRISMA_DATABASE_URL || "").trim() },
].filter((source) => source.url);

if (!targetUrl) throw new Error("SUPABASE_DATABASE_URL is required.");
if (sources.length === 0) throw new Error("Set NEON_DATABASE_URL and/or PRISMA_DATABASE_URL to migrate legacy records.");

const quote = (identifier) => `"${String(identifier).replaceAll('"', '""')}"`;
const qualified = (schema, table) => `${quote(schema)}.${quote(table)}`;

async function listTables(client) {
  const result = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name",
  );
  return result.rows.map((row) => row.table_name);
}

async function primaryKeyColumns(client, table) {
  const result = await client.query(
    `SELECT kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name=kcu.constraint_name AND tc.table_schema=kcu.table_schema
      WHERE tc.table_schema='public' AND tc.table_name=$1 AND tc.constraint_type='PRIMARY KEY'
      ORDER BY kcu.ordinal_position`,
    [table],
  );
  return result.rows.map((row) => row.column_name);
}

async function columns(client, table) {
  const result = await client.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
    [table],
  );
  return result.rows.map((row) => row.column_name);
}

async function migrateTable(source, target, table) {
  const [sourceColumns, targetColumns, sourcePk, targetPk] = await Promise.all([
    columns(source, table), columns(target, table),
    primaryKeyColumns(source, table), primaryKeyColumns(target, table),
  ]);
  if (!targetColumns.length) return { table, status: "SKIPPED_TARGET_TABLE_MISSING" };
  if (!sourcePk.length || sourcePk.join("|") !== targetPk.join("|")) {
    return { table, status: "SKIPPED_PRIMARY_KEY_MISMATCH", sourcePk, targetPk };
  }
  const sharedColumns = sourceColumns.filter((column) => targetColumns.includes(column));
  if (!sharedColumns.length || !sourcePk.every((column) => sharedColumns.includes(column))) {
    return { table, status: "SKIPPED_NO_SAFE_COLUMN_MAPPING" };
  }

  const sourceCount = Number((await source.query(`SELECT COUNT(*)::bigint AS count FROM ${qualified("public", table)}`)).rows[0].count);
  const targetCountBefore = Number((await target.query(`SELECT COUNT(*)::bigint AS count FROM ${qualified("public", table)}`)).rows[0].count);
  if (!apply) return { table, status: "DRY_RUN", sourceCount, targetCountBefore, sharedColumns: sharedColumns.length };

  const columnSql = sharedColumns.map(quote).join(",");
  const placeholders = sharedColumns.map((_, index) => `$${index + 1}`).join(",");
  const insertSql = `INSERT INTO ${qualified("public", table)} (${columnSql}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
  let inserted = 0;
  await target.query("BEGIN");
  try {
    const pageSize = 300;
    for (let offset = 0; offset < sourceCount; offset += pageSize) {
      const page = await source.query(
        `SELECT ${columnSql} FROM ${qualified("public", table)} ORDER BY ${sourcePk.map(quote).join(",")} LIMIT $1 OFFSET $2`,
        [pageSize, offset],
      );
      for (const row of page.rows) {
        const values = sharedColumns.map((column) => row[column]);
        const result = await target.query(insertSql, values);
        inserted += result.rowCount || 0;
      }
    }
    if (sourcePk.length === 1) {
      const key = sourcePk[0];
      const typeResult = await target.query(
        "SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name=$2",
        [table, key],
      );
      if (["smallint", "integer", "bigint"].includes(typeResult.rows[0]?.data_type)) {
        const maxResult = await target.query(`SELECT MAX(${quote(key)}) AS max_id FROM ${qualified("public", table)}`);
        const maxId = maxResult.rows[0].max_id;
        if (maxId !== null) {
          await target.query("SELECT setval(pg_get_serial_sequence($1,$2),$3,true)", [`public.${table}`, key, maxId]).catch(() => {});
        }
      }
    }
    await target.query("COMMIT");
  } catch (error) {
    await target.query("ROLLBACK").catch(() => {});
    throw error;
  }
  const targetCountAfter = Number((await target.query(`SELECT COUNT(*)::bigint AS count FROM ${qualified("public", table)}`)).rows[0].count);
  return { table, status: "MIGRATED", sourceCount, targetCountBefore, inserted, targetCountAfter };
}

const target = new Client({ connectionString: targetUrl, ssl: { rejectUnauthorized: false } });
const report = { mode: apply ? "APPLY" : "DRY_RUN", target: "supabase", sources: [] };
await target.connect();
try {
  await target.query("SELECT 1");
  for (const sourceConfig of sources) {
    const source = new Client({ connectionString: sourceConfig.url, ssl: { rejectUnauthorized: false } });
    const sourceReport = { database: sourceConfig.id, tables: [] };
    try {
      await source.connect();
      const sourceTables = await listTables(source);
      for (const table of sourceTables) {
        try {
          sourceReport.tables.push(await migrateTable(source, target, table));
        } catch (error) {
          sourceReport.tables.push({ table, status: "FAILED", code: error.code || "MIGRATION_FAILED", message: error.message });
        }
      }
    } catch (error) {
      sourceReport.status = "SOURCE_UNAVAILABLE";
      sourceReport.errorCode = error.code || "SOURCE_CONNECTION_FAILED";
    } finally {
      await source.end().catch(() => {});
    }
    report.sources.push(sourceReport);
  }
} finally {
  await target.end();
}
process.stdout.write(JSON.stringify(report, null, 2) + "\n");
if (report.sources.some((source) => source.status === "SOURCE_UNAVAILABLE" || source.tables?.some((table) => table.status === "FAILED"))) {
  process.exitCode = 1;
}
