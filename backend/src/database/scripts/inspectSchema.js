
import Database from "better-sqlite3";

const db = new Database(
  "./data/universal-ai-assistant.sqlite",
  { readonly: true }
);

try {
  const tables = db.prepare(`
    SELECT name, sql
    FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all();

  for (const table of tables) {
    console.log(`\nTABLE: ${table.name}`);
    console.log(table.sql);

    const columns = db.pragma(`table_info("${table.name}")`);

    console.table(
      columns.map((column) => ({
        name: column.name,
        type: column.type,
        notNull: column.notnull,
        primaryKey: column.pk,
        defaultValue: column.dflt_value,
      }))
    );
  }
} finally {
  db.close();
}
