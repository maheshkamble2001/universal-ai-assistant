import db from "../../config/database.js";
import { createHash } from "node:crypto";
import {
  buildCreateTableSql,
  mapSqliteType,
  mapSqliteRowValues,
} from "./sqlitePostgresSchemaBuilder.js";

const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
const validAction = new Set(["NO ACTION", "RESTRICT", "SET NULL", "SET DEFAULT", "CASCADE"]);


function getSqliteSchema() {
  const tables = db.prepare(`
    SELECT name, sql FROM sqlite_master
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all();

  return tables.map(({ name, sql }) => {
    const rawColumns = db.pragma(`table_xinfo(${quote(name)})`);
    const rawIndexes = db.pragma(`index_list(${quote(name)})`);
    const unsupportedFeatures = [];
    if (/^\s*CREATE\s+VIRTUAL\s+TABLE/i.test(String(sql || ""))) {
      unsupportedFeatures.push("VIRTUAL_TABLE");
    }
    if (rawColumns.some((column) => Number(column.hidden || 0) !== 0)) {
      unsupportedFeatures.push("GENERATED_OR_HIDDEN_COLUMNS");
    }
    const columns = rawColumns
      .filter((column) => Number(column.hidden || 0) === 0)
      .map((column) => ({
        name: column.name,
        sourceType: column.type || "",
        targetType: mapSqliteType(column.type),
        nullable: column.notnull !== 1 && column.pk === 0,
        primaryKeyPosition: Number(column.pk || 0),
        defaultValue: column.dflt_value,
      }));

    const foreignKeys = db.pragma(`foreign_key_list(${quote(name)})`).map((fk) => {
      const targetPrimaryKey = db.pragma(`table_info(${quote(fk.table)})`)
        .filter((column) => Number(column.pk || 0) > 0)
        .sort((left, right) => Number(left.pk) - Number(right.pk));
      return {
        id: fk.id, sequence: fk.seq, from: fk.from, table: fk.table,
        to: fk.to || targetPrimaryKey[Number(fk.seq)]?.name || fk.from,
        onUpdate: validAction.has(String(fk.on_update).toUpperCase()) ? String(fk.on_update).toUpperCase() : "NO ACTION",
        onDelete: validAction.has(String(fk.on_delete).toUpperCase()) ? String(fk.on_delete).toUpperCase() : "NO ACTION",
      };
    });

    const indexes = rawIndexes
      .filter((index) => index.origin !== "pk")
      .map((index) => {
        const indexColumns = db.pragma(`index_info(${quote(index.name)})`);
        if (indexColumns.some((column) => !column.name)) {
          unsupportedFeatures.push("EXPRESSION_INDEX");
        }
        const indexSql = db.prepare(
          "SELECT sql FROM sqlite_master WHERE type = 'index' AND name = ?",
        ).get(index.name)?.sql || "";
        const whereMatch = Number(index.partial || 0) === 1
          ? String(indexSql).match(/\bWHERE\b([\s\S]+)$/i)
          : null;
        if (Number(index.partial || 0) === 1 && !whereMatch) {
          unsupportedFeatures.push("PARTIAL_INDEX_PREDICATE");
        }
        return {
          name: index.name,
          unique: Boolean(index.unique),
          columns: indexColumns.map((column) => column.name).filter(Boolean),
          where: whereMatch ? whereMatch[1].trim().replace(/;\s*$/, "") : null,
        };
      })
      .filter((index) => index.columns.length > 0);

    const primaryKeyColumns = columns.filter((column) => column.primaryKeyPosition > 0);
    // SQLite exact INTEGER PRIMARY KEY aliases rowid even without AUTOINCREMENT.
    const autoIncrement = /AUTOINCREMENT/i.test(String(sql || ""))
      || (primaryKeyColumns.length === 1 && /^INTEGER$/i.test(primaryKeyColumns[0].sourceType));
    return {
      name, columns, foreignKeys, indexes, autoIncrement,
      unsupportedFeatures: [...new Set(unsupportedFeatures)],
      sourceSql: sql || null,
    };
  });
}

export function inspectSqliteMigrationSchema() {
  const tables = getSqliteSchema();
  const counts = Object.fromEntries(tables.map((table) => [
    table.name,
    Number(db.prepare(`SELECT COUNT(*) AS count FROM ${quote(table.name)}`).get().count),
  ]));
  return {
    source: "sqlite",
    engine: "SQLITE",
    tableCount: tables.length,
    totalRows: Object.values(counts).reduce((sum, count) => sum + count, 0),
    compatibility: {
      supported: tables.every((table) => table.unsupportedFeatures.length === 0),
      unsupportedFeatureCount: tables.reduce((sum, table) => sum + table.unsupportedFeatures.length, 0),
    },
    tables: tables.map((table) => ({ ...table, rowCount: counts[table.name] })),
  };
}

const buildCreateTable = buildCreateTableSql;


async function countTargetTables(adapter) {
  const result = await adapter.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name NOT LIKE 'pg_%'
    ORDER BY table_name
  `);
  return result.rows || [];
}

export function selectMigrationTables(schema, selectedTableNames) {
  if (!Array.isArray(selectedTableNames) || selectedTableNames.length === 0) {
    throw Object.assign(new Error("TABLE_SELECTION_REQUIRED"), { code: "TABLE_SELECTION_REQUIRED" });
  }
  const requested = [...new Set(selectedTableNames)];
  if (requested.length !== selectedTableNames.length || requested.some((name) => typeof name !== "string" || !name.trim())) {
    throw Object.assign(new Error("INVALID_TABLE_SELECTION"), { code: "INVALID_TABLE_SELECTION" });
  }
  const byName = new Map(schema.map((table) => [table.name, table]));
  const unknown = requested.filter((name) => !byName.has(name));
  if (unknown.length) {
    throw Object.assign(new Error("UNKNOWN_SOURCE_TABLE"), { code: "UNKNOWN_SOURCE_TABLE", details: unknown });
  }

  // Relationships are intentionally managed by Sequelize, not PostgreSQL FK constraints.
  // A selected child table can therefore be migrated independently of its parent table.
  return requested.map((name) => byName.get(name));
}

export async function migrateSqliteToPostgres(adapter, { batchSize = 250, onProgress = () => {}, selectedTables } = {}) {
  const allTables = getSqliteSchema();
  if (!allTables.length) throw Object.assign(new Error("SOURCE_HAS_NO_TABLES"), { code: "SOURCE_HAS_NO_TABLES" });
  const schema = selectMigrationTables(allTables, selectedTables);
  const unsupportedTables = schema
    .filter((table) => table.unsupportedFeatures.length > 0)
    .map((table) => ({ table: table.name, features: table.unsupportedFeatures }));
  if (unsupportedTables.length) {
    throw Object.assign(new Error("UNSUPPORTED_SQLITE_FEATURES"), {
      code: "UNSUPPORTED_SQLITE_FEATURES",
      details: unsupportedTables,
    });
  }
  const existingRows = await countTargetTables(adapter);
  const existingNames = new Set(existingRows.map((table) => table.table_name));
  const existingTableNames = new Set();
  const sourceRowCounts = new Map();

  // Existing destination tables are preserved. Reuse them only when their
  // source columns and row counts match; never overwrite or re-copy their rows.
  for (const table of schema) {
    const sourceCount = Number(db.prepare(`SELECT COUNT(*) AS count FROM ${quote(table.name)}`).get().count);
    sourceRowCounts.set(table.name, sourceCount);
    if (!existingNames.has(table.name)) continue;

    const columnResult = await adapter.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
      [table.name],
    );
    const targetColumns = new Set((columnResult.rows || []).map((row) => row.column_name));
    const missingColumns = table.columns.map((column) => column.name).filter((name) => !targetColumns.has(name));
    if (missingColumns.length) {
      throw Object.assign(new Error(`EXISTING_TABLE_SCHEMA_MISMATCH:${table.name}`), {
        code: "EXISTING_TABLE_SCHEMA_MISMATCH",
        details: { table: table.name, missingColumns },
      });
    }
    const targetCount = await adapter.query(`SELECT COUNT(*)::bigint AS count FROM ${quote("public")}.${quote(table.name)}`);
    const destinationCount = Number(targetCount.rows?.[0]?.count || 0);
    if (destinationCount !== sourceCount) {
      throw Object.assign(new Error(`EXISTING_TABLE_ROW_COUNT_MISMATCH:${table.name}`), {
        code: "EXISTING_TABLE_ROW_COUNT_MISMATCH",
        details: { table: table.name, sourceRows: sourceCount, destinationRows: destinationCount },
      });
    }

    const primaryKeyColumns = table.columns
      .filter((column) => column.primaryKeyPosition > 0)
      .sort((left, right) => left.primaryKeyPosition - right.primaryKeyPosition);
    if (!primaryKeyColumns.length) {
      throw Object.assign(new Error(`EXISTING_TABLE_PRIMARY_KEY_REQUIRED:${table.name}`), {
        code: "EXISTING_TABLE_PRIMARY_KEY_REQUIRED",
        details: { table: table.name },
      });
    }
    const keyNames = primaryKeyColumns.map((column) => column.name);
    const sourceKeys = db.prepare(
      `SELECT ${keyNames.map(quote).join(", ")} FROM ${quote(table.name)}`,
    ).all().map((row) => JSON.stringify(keyNames.map((name) => row[name] == null ? null : String(row[name]))));
    const targetKeysResult = await adapter.query(
      `SELECT ${keyNames.map(quote).join(", ")} FROM ${quote("public")}.${quote(table.name)}`,
    );
    const targetKeys = (targetKeysResult.rows || [])
      .map((row) => JSON.stringify(keyNames.map((name) => row[name] == null ? null : String(row[name]))));
    const sourceKeySet = new Set(sourceKeys);
    const targetKeySet = new Set(targetKeys);
    const keysMatch = sourceKeySet.size === sourceKeys.length
      && targetKeySet.size === targetKeys.length
      && sourceKeySet.size === targetKeySet.size
      && [...sourceKeySet].every((key) => targetKeySet.has(key));
    if (!keysMatch) {
      throw Object.assign(new Error(`EXISTING_TABLE_PRIMARY_KEY_MISMATCH:${table.name}`), {
        code: "EXISTING_TABLE_PRIMARY_KEY_MISMATCH",
        details: { table: table.name, sourceKeyCount: sourceKeySet.size, destinationKeyCount: targetKeySet.size },
      });
    }
    existingTableNames.add(table.name);
  }

  if (typeof adapter.withTransaction !== "function") {
    throw Object.assign(new Error("TRANSACTION_SUPPORT_REQUIRED"), { code: "TRANSACTION_SUPPORT_REQUIRED" });
  }
  let migrationPhase = "BEGIN_TRANSACTION";
  let migrationTable = null;
  return adapter.withTransaction(async (transaction) => {
    const results = [];
    try {
      migrationPhase = "CREATE_SCHEMA";
      await transaction.query(`CREATE SCHEMA IF NOT EXISTS ${quote("public")}`);
      migrationPhase = "CREATE_TABLES";
      for (const table of schema) {
        migrationTable = table.name;
        if (!existingTableNames.has(table.name)) {
          await transaction.query(buildCreateTable(table));
        }
        onProgress({ phase: "CREATE_TABLES", table: table.name, reusedExisting: existingTableNames.has(table.name) });
      }

      // No database-level foreign keys are created. Sequelize owns associations.

      migrationPhase = "CREATE_INDEXES";
      for (const table of schema) {
        migrationTable = table.name;
        if (existingTableNames.has(table.name)) continue;
        for (const index of table.indexes) {
        const indexIdentity = `${table.name}\u0000${index.name}`;
        const name = `idx_${createHash("sha256").update(indexIdentity).digest("hex").slice(0, 56)}`;
        const predicate = index.where ? ` WHERE ${index.where}` : "";
        await transaction.query(`CREATE ${index.unique ? "UNIQUE " : ""}INDEX ${quote(name)} ON ${quote("public")}.${quote(table.name)} (${index.columns.map(quote).join(", ")})${predicate}`);
      }
    }

      migrationPhase = "COPY_DATA";

      for (const table of schema) {
        migrationTable = table.name;
        if (existingTableNames.has(table.name)) {
          const verifiedRows = sourceRowCounts.get(table.name);
          results.push({
            table: table.name,
            sourceRows: verifiedRows,
            destinationRows: verifiedRows,
            status: "REUSED_EXISTING_VERIFIED",
          });
          onProgress({ phase: "COPY_DATA", table: table.name, skipped: true, reason: "ALREADY_EXISTS_AND_VERIFIED" });
          continue;
        }
        const columns = table.columns.map((column) => column.name);
      const select = db.prepare(`SELECT ${columns.map(quote).join(", ")} FROM ${quote(table.name)}`);
      const insertSql = `INSERT INTO ${quote("public")}.${quote(table.name)} (${columns.map(quote).join(", ")}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})`;
      const insertBatch = [];
      let copied = 0;
      const flush = async () => {
        if (!insertBatch.length) return;
        for (const row of insertBatch.splice(0)) {
          const values = mapSqliteRowValues(row, table.columns, copied + 1, table.name);
          await transaction.query(insertSql, values);
          copied += 1;
        }
      };
      for (const row of select.iterate()) {
        insertBatch.push(row);
        if (insertBatch.length >= batchSize) await flush();
      }
      await flush();
        migrationPhase = "VERIFY_ROWS";
        const targetCount = await transaction.query(`SELECT COUNT(*)::bigint AS count FROM ${quote("public")}.${quote(table.name)}`);
      const verified = Number(targetCount.rows?.[0]?.count || 0);
      if (verified !== copied) {
        throw Object.assign(new Error(`ROW_COUNT_MISMATCH:${table.name}`), { code: "ROW_COUNT_MISMATCH" });
      }
        migrationPhase = "SYNC_IDENTITY";
        if (table.autoIncrement) {
        const identityColumn = table.columns.find((column) => column.primaryKeyPosition === 1 && /INT/i.test(column.sourceType));
        if (identityColumn) {
          await transaction.query(
            `SELECT setval(pg_get_serial_sequence($1, $2), GREATEST(COALESCE((SELECT MAX(${quote(identityColumn.name)}) FROM ${quote("public")}.${quote(table.name)}), 1), 1), EXISTS (SELECT 1 FROM ${quote("public")}.${quote(table.name)}))`,
            [`public.${table.name}`, identityColumn.name],
          );
        }
      }
      results.push({ table: table.name, sourceRows: copied, destinationRows: verified, status: "VERIFIED" });
      onProgress({ phase: "COPY_DATA", table: table.name, copiedRows: copied });
    }

      return {
        status: "COMPLETED",
        tableCount: results.length,
        totalRows: results.reduce((sum, item) => sum + item.sourceRows, 0),
        createdTableCount: results.filter((item) => item.status === "VERIFIED").length,
        reusedTableCount: results.filter((item) => item.status === "REUSED_EXISTING_VERIFIED").length,
        relationships: "MANAGED_BY_SEQUELIZE_NO_DATABASE_FOREIGN_KEYS",
        tables: results,
      };
    } catch (error) {
      error.migrationPhase = migrationPhase;
      error.migrationTable = migrationTable;
      throw error;
    }
  });
}
