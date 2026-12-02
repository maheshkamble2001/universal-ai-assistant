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
  if (/DATE|TIME/.test(type)) return "TIMESTAMP";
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
    const columns = db.pragma(`table_xinfo(${quote(name)})`)
      .filter((column) => Number(column.hidden || 0) === 0)
      .map((column) => ({
        name: column.name,
        sourceType: column.type || "",
        targetType: mapType(column.type),
        nullable: column.notnull !== 1 && column.pk === 0,
        primaryKeyPosition: Number(column.pk || 0),
        defaultValue: column.dflt_value,
      }));

    const foreignKeys = db.pragma(`foreign_key_list(${quote(name)})`).map((fk) => ({
      id: fk.id, sequence: fk.seq, from: fk.from, table: fk.table, to: fk.to || null,
      onUpdate: validAction.has(String(fk.on_update).toUpperCase()) ? String(fk.on_update).toUpperCase() : "NO ACTION",
      onDelete: validAction.has(String(fk.on_delete).toUpperCase()) ? String(fk.on_delete).toUpperCase() : "NO ACTION",
    }));

    const indexes = db.pragma(`index_list(${quote(name)})`)
      .filter((index) => index.origin !== "pk" && Number(index.partial || 0) === 0)
      .map((index) => ({
        name: index.name, unique: Boolean(index.unique),
        columns: db.pragma(`index_info(${quote(index.name)})`).map((column) => column.name).filter(Boolean),
      }))
      .filter((index) => index.columns.length > 0);

    return { name, columns, foreignKeys, indexes, sourceSql: sql || null };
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
  if (primary.length) parts.push(`PRIMARY KEY (${primary.map((column) => quote(column.name)).join(", ")})`);
  return `CREATE TABLE ${quote("public")}.${quote(table.name)} (${parts.join(", ")})`;
}

function buildForeignKey(table, foreignKey, suffix) {
  const columns = table.foreignKeys.filter((item) => item.id === foreignKey.id).sort((a,b) => a.sequence-b.sequence);
  const sourceCols = columns.map((item) => quote(item.from)).join(", ");
  const targetCols = columns.map((item) => quote(item.to || item.from)).join(", ");
  const targetTable = quote(foreignKey.table);
  return `ALTER TABLE ${quote("public")}.${quote(table.name)} ADD CONSTRAINT ${quote(`fk_${table.name}_${foreignKey.id}_${suffix}`.slice(0,63))} FOREIGN KEY (${sourceCols}) REFERENCES ${quote("public")}.${targetTable} (${targetCols}) ON UPDATE ${foreignKey.onUpdate} ON DELETE ${foreignKey.onDelete}`;
}

async function countTargetTables(adapter) {
  const result = await transaction.query(`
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
  return adapter.withTransaction(async (transaction) => {
    const results = [];
    await transaction.query(`CREATE SCHEMA IF NOT EXISTS ${quote("public")}`);
    for (const table of schema) {
      await transaction.query(buildCreateTable(table));
      onProgress({ phase: "CREATE_TABLES", table: table.name });
    }

    for (const table of schema) {
      const fkGroups = [...new Map(table.foreignKeys.map((fk) => [fk.id, fk])).values()];
      for (const fk of fkGroups) {
        if (!schema.some((candidate) => candidate.name === fk.table)) {
          throw Object.assign(new Error(`FOREIGN_KEY_TARGET_MISSING:${fk.table}`), { code: "FOREIGN_KEY_TARGET_MISSING" });
        }
        await transaction.query(buildForeignKey(table, fk, fk.id));
      }
    }

    for (const table of schema) {
      for (const index of table.indexes) {
        const name = `idx_${table.name}_${index.name}`.slice(0,63);
        await transaction.query(`CREATE ${index.unique ? "UNIQUE " : ""}INDEX ${quote(name)} ON ${quote("public")}.${quote(table.name)} (${index.columns.map(quote).join(", ")})`);
      }
    }

    for (const table of schema) {
      const columns = table.columns.map((column) => column.name);
      const select = db.prepare(`SELECT ${columns.map(quote).join(", ")} FROM ${quote(table.name)}`);
      const insertSql = `INSERT INTO ${quote("public")}.${quote(table.name)} (${columns.map(quote).join(", ")}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})`;
      const insertBatch = [];
      let copied = 0;
      const flush = async () => {
        if (!insertBatch.length) return;
        for (const row of insertBatch.splice(0)) {
          await transaction.query(insertSql, columns.map((column) => row[column] === undefined ? null : row[column]));
          copied += 1;
        }
      };
      for (const row of select.iterate()) {
        insertBatch.push(row);
        if (insertBatch.length >= batchSize) await flush();
      }
      await flush();
      const targetCount = await transaction.query(`SELECT COUNT(*)::bigint AS count FROM ${quote("public")}.${quote(table.name)}`);
      const verified = Number(targetCount.rows?.[0]?.count || 0);
      if (verified !== copied) {
        throw Object.assign(new Error(`ROW_COUNT_MISMATCH:${table.name}`), { code: "ROW_COUNT_MISMATCH" });
      }
      results.push({ table: table.name, sourceRows: copied, destinationRows: verified, status: "VERIFIED" });
      onProgress({ phase: "COPY_DATA", table: table.name, copiedRows: copied });
    }

    return { status: "COMPLETED", tableCount: results.length, totalRows: results.reduce((sum, item) => sum + item.sourceRows, 0), tables: results };
  });
}
