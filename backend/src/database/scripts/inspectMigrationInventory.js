import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const databasePath = process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH
  ? path.resolve(process.env.UNIVERSAL_AI_ASSISTANT_DB_PATH)
  : path.resolve(__dirname, "../../../data/universal-ai-assistant.sqlite");

const db = new Database(databasePath, {
  readonly: true,
  fileMustExist: true,
});

function quoteIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

try {
  const tables = db.prepare(`
    SELECT name, sql
    FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all();

  const inventory = tables.map(({ name, sql }) => {
    const quotedName = quoteIdentifier(name);
    const rowCount = db.prepare(`SELECT COUNT(*) AS count FROM ${quotedName}`).get().count;
    const columns = db.pragma(`table_info(${quotedName})`);
    const foreignKeys = db.pragma(`foreign_key_list(${quotedName})`);
    const indexes = db.pragma(`index_list(${quotedName})`);

    return {
      table: name,
      rowCount,
      columns: columns.map((column) => ({
        name: column.name,
        type: column.type,
        notNull: Boolean(column.notnull),
        primaryKeyOrder: column.pk,
        defaultValue: column.dflt_value,
      })),
      foreignKeys: foreignKeys.map((key) => ({
        fromColumn: key.from,
        targetTable: key.table,
        targetColumn: key.to,
        onUpdate: key.on_update,
        onDelete: key.on_delete,
      })),
      indexes: indexes.map((index) => ({
        name: index.name,
        unique: Boolean(index.unique),
        origin: index.origin,
      })),
      createSql: sql,
    };
  });

  const result = {
    database: path.basename(databasePath),
    readOnly: true,
    tableCount: inventory.length,
    totalRows: inventory.reduce((total, table) => total + table.rowCount, 0),
    tables: inventory,
    foreignKeyCheck: db.pragma("foreign_key_check"),
  };

  console.log(JSON.stringify(result, null, 2));
} finally {
  db.close();
}
