import db from "../../config/database.js";

const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
const validAction = new Set(["NO ACTION", "RESTRICT", "SET NULL", "SET DEFAULT", "CASCADE"]);
const mapType = (declared = "") => {
  const type = String(declared).toUpperCase();
  if (/INT/.test(type)) return "BIGINT";
  if (/CHAR|CLOB|TEXT/.test(type)) return "TEXT";
  if (/BLOB/.test(type) || !type) return "BYTEA";
  if (/REAL|FLOA|DOUB/.test(type)) return "DOUBLE PRECISION";
  if (/BOOL/.test(type)) return "BOOLEAN";
  // Keep SQLite date/time values as text to preserve their original representation.
  if (/DATE|TIME/.test(type)) return "TEXT";
  if (/DEC|NUM/.test(type)) return "NUMERIC";
  return "TEXT";
};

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
    if (/^\\s*CREATE\\s+VIRTUAL\\s+TABLE/i.test(String(sql || ""))) {
      unsupportedFeatures.push("VIRTUAL_TABLE");
    }
    if (rawColumns.some((column) => Number(column.hidden || 0) !== 0)) {
      unsupportedFeatures.push("GENERATED_OR_HIDDEN_COLUMNS");
    }
    if (rawIndexes.some((index) => Number(index.partial || 0) === 1)) {
      unsupportedFeatures.push("PARTIAL_INDEX");
    }
    const columns = rawColumns
      .filter((column) => Number(column.hidden || 0) === 0)
      .map((column) => ({
        name: column.name,
        sourceType: column.type || "",
        targetType: mapType(column.type),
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
      .filter((index) => index.origin !== "pk" && Number(index.partial || 0) === 0)
      .map((index) => {
        const indexColumns = db.pragma(`index_info(${quote(index.name)})`);
        if (indexColumns.some((column) => !column.name)) {
          unsupportedFeatures.push("EXPRESSION_INDEX");
        }
        return {
          name: index.name,
          unique: Boolean(index.unique),
          columns: indexColumns.map((column) => column.name).filter(Boolean),
        };
      })
      .filter((index) => index.columns.length > 0);

    const autoIncrement = /AUTOINCREMENT/i.test(String(sql || ""));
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

function buildCreateTable(table) {
  const parts = table.columns.map((column) => {
    const definition = [quote(column.name), column.targetType];
    if (!column.nullable) definition.push("NOT NULL");
    if (column.defaultValue !== null && column.defaultValue !== undefined) {
      const value = String(column.defaultValue);
      if (/^(CURRENT_TIMESTAMP|CURRENT_DATE|CURRENT_TIME)$/i.test(value) || /^-?\d+(\.\d+)?$/.test(value) || /^'.*'$/.test(value)) {
        definition.push("DEFAULT", value);
      }
    }
    return definition.join(" ");
  });
  const primary = table.columns.filter((column) => column.primaryKeyPosition > 0)
    .sort((a, b) => a.primaryKeyPosition - b.primaryKeyPosition);
  if (primary.length) {
    if (table.autoIncrement && primary.length === 1 && /INT/i.test(primary[0].sourceType)) {
      const definitionIndex = table.columns.findIndex((column) => column.name === primary[0].name);
      parts[definitionIndex] = parts[definitionIndex].replace(
        quote(primary[0].name) + " " + primary[0].targetType,
        quote(primary[0].name) + " " + primary[0].targetType + " GENERATED BY DEFAULT AS IDENTITY",
      );
    }
    parts.push(`PRIMARY KEY (${primary.map((column) => quote(column.name)).join(", ")})`);
  }
  return `CREATE TABLE ${quote("public")}.${quote(table.name)} (${parts.join(", ")})`;
}

function buildForeignKey(table, foreignKey, suffix) {
  const columns = table.foreignKeys.filter((item) => item.id === foreignKey.id).sort((a,b) => a.sequence-b.sequence);
  const sourceCols = columns.map((item) => quote(item.from)).join(", ");
  const targetCols = columns.map((item) => quote(item.to)).join(", ");
  const targetTable = quote(foreignKey.table);
  return `ALTER TABLE ${quote("public")}.${quote(table.name)} ADD CONSTRAINT ${quote(`fk_${table.name}_${foreignKey.id}_${suffix}`.slice(0,63))} FOREIGN KEY (${sourceCols}) REFERENCES ${quote("public")}.${targetTable} (${targetCols}) ON UPDATE ${foreignKey.onUpdate} ON DELETE ${foreignKey.onDelete} DEFERRABLE INITIALLY DEFERRED`;
}

async function countTargetTables(adapter) {
  const result = await adapter.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name NOT LIKE 'pg_%'
    ORDER BY table_name
  `);
  return result.rows || [];
}

export async function migrateSqliteToPostgres(adapter, { batchSize = 250, onProgress = () => {} } = {}) {
  const schema = getSqliteSchema();
  if (!schema.length) throw Object.assign(new Error("SOURCE_HAS_NO_TABLES"), { code: "SOURCE_HAS_NO_TABLES" });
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
        await transaction.query(`CREATE ${index.unique ? "UNIQUE " : ""}INDEX ${quote(name)} ON ${quote("public")}.${quote(table.name)} (${index.columns.map(quote).join(", ")})`);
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
          await transaction.query(insertSql, columns.map((column) => {
            const value = row[column.name];
            if (value === undefined) return null;
            if (/BOOL/i.test(column.sourceType)) return value === null ? null : Boolean(value);
            return value;
          }));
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
