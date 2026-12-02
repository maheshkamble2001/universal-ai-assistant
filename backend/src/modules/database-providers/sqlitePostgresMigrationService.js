import db from "../../config/database.js";
import {
  buildCreateTableSql,
  buildForeignKeySql,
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

const buildForeignKey = (table, foreignKey) => buildForeignKeySql(table, foreignKey);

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
  const selected = requested.map((name) => byName.get(name));
  const selectedNames = new Set(requested);
  const dependencies = selected.flatMap((table) => table.foreignKeys
    .filter((fk) => !selectedNames.has(fk.table))
    .map((fk) => ({ table: table.name, requires: fk.table })));
  if (dependencies.length) {
    throw Object.assign(new Error("TABLE_DEPENDENCIES_REQUIRED"), {
      code: "TABLE_DEPENDENCIES_REQUIRED",
      details: dependencies,
    });
  }
  return selected;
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
  const existing = await countTargetTables(adapter);
  if (existing.length) {
    throw Object.assign(new Error("DESTINATION_NOT_EMPTY"), {
      code: "DESTINATION_NOT_EMPTY",
      details: existing.map((table) => table.table_name),
    });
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
        await transaction.query(buildCreateTable(table));
      onProgress({ phase: "CREATE_TABLES", table: table.name });
    }

      migrationPhase = "CREATE_FOREIGN_KEYS";
      for (const table of schema) {
        migrationTable = table.name;
        const fkGroups = [...new Map(table.foreignKeys.map((fk) => [fk.id, fk])).values()];
      for (const fk of fkGroups) {
        if (!schema.some((candidate) => candidate.name === fk.table)) {
          throw Object.assign(new Error(`FOREIGN_KEY_TARGET_MISSING:${fk.table}`), { code: "FOREIGN_KEY_TARGET_MISSING" });
        }
        await transaction.query(buildForeignKey(table, fk, fk.id));
      }
    }

      migrationPhase = "CREATE_INDEXES";
      for (const table of schema) {
        migrationTable = table.name;
        for (const index of table.indexes) {
        const name = `idx_${table.name}_${index.name}`.slice(0,63);
        const predicate = index.where ? ` WHERE ${index.where}` : "";
        await transaction.query(`CREATE ${index.unique ? "UNIQUE " : ""}INDEX ${quote(name)} ON ${quote("public")}.${quote(table.name)} (${index.columns.map(quote).join(", ")})${predicate}`);
      }
    }

    // Foreign keys are deferred until commit so child rows can be copied before parent rows.
      migrationPhase = "COPY_DATA";
      await transaction.query("SET CONSTRAINTS ALL DEFERRED");

      for (const table of schema) {
        migrationTable = table.name;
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

      return { status: "COMPLETED", tableCount: results.length, totalRows: results.reduce((sum, item) => sum + item.sourceRows, 0), tables: results };
    } catch (error) {
      error.migrationPhase = migrationPhase;
      error.migrationTable = migrationTable;
      throw error;
    }
  });
}
