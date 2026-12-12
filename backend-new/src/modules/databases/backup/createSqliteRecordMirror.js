function identifier(value, label) {
  const name = String(value ?? "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new TypeError(`${label} must be a safe SQLite identifier.`);
  }
  return `"${name.replaceAll('"', '""')}"`;
}

function sqliteValue(value) {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (value === null || ["string", "number", "bigint"].includes(typeof value)) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "object") return JSON.stringify(value);
  throw new TypeError("Unsupported SQLite mirror value.");
}

function tableMetadata(sqlite, tableName) {
  const table = identifier(tableName, "tableName");
  const columns = sqlite.pragma(`table_info(${table})`);
  if (!columns.length) {
    throw Object.assign(new Error(`SQLite mirror table ${tableName} does not exist.`), {
      code: "SQLITE_MIRROR_TABLE_MISSING",
      tableName,
    });
  }
  return { table, columns };
}

/**
 * Applies a model-shaped record change to its local SQLite mirror.
 * The caller must pass the exact owning table and primary-key values.
 * No schema is inferred or created here; schema initialization is separate.
 */
export function createSqliteRecordMirror({ sqlite } = {}) {
  if (!sqlite || typeof sqlite.prepare !== "function" || typeof sqlite.transaction !== "function") {
    throw new TypeError("A better-sqlite3 connection is required.");
  }

  function upsert({ tableName, record } = {}) {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new TypeError("record must be a plain object.");
    }
    const { table, columns } = tableMetadata(sqlite, tableName);
    const known = new Set(columns.map((column) => column.name));
    const entries = Object.entries(record).filter(([key, value]) => known.has(key) && value !== undefined);
    if (!entries.length) throw new TypeError("record has no columns present in the SQLite table.");
    const primaryKeys = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
    if (!primaryKeys.length) throw new TypeError(`SQLite table ${tableName} has no primary key.`);
    const values = Object.fromEntries(entries.map(([key, value]) => [key, sqliteValue(value)]));
    for (const key of primaryKeys) {
      if (values[key.name] === undefined || values[key.name] === null) {
        throw new TypeError(`Primary key ${key.name} is required for SQLite mirror upsert.`);
      }
    }
    const names = entries.map(([key]) => identifier(key, "column"));
    const placeholders = entries.map(() => "?");
    const conflict = primaryKeys.map((key) => identifier(key.name, "primary key")).join(", ");
    const updates = entries
      .filter(([key]) => !primaryKeys.some((primary) => primary.name === key))
      .map(([key]) => `${identifier(key, "column")} = excluded.${identifier(key, "column")}`);
    const sql = `INSERT INTO ${table} (${names.join(", ")}) VALUES (${placeholders.join(", ")}) ON CONFLICT (${conflict}) ${updates.length ? `DO UPDATE SET ${updates.join(", ")}` : "DO NOTHING"}`;
    return sqlite.prepare(sql).run(...entries.map(([key]) => values[key]));
  }

  function remove({ tableName, recordKey } = {}) {
    if (!recordKey || typeof recordKey !== "object" || Array.isArray(recordKey)) {
      throw new TypeError("recordKey must contain the table primary-key fields.");
    }
    const { table, columns } = tableMetadata(sqlite, tableName);
    const primaryKeys = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk);
    if (!primaryKeys.length) throw new TypeError(`SQLite table ${tableName} has no primary key.`);
    const predicates = primaryKeys.map((key) => {
      if (recordKey[key.name] === undefined || recordKey[key.name] === null) {
        throw new TypeError(`Primary key ${key.name} is required for SQLite mirror delete.`);
      }
      return `${identifier(key.name, "primary key")} = ?`;
    });
    return sqlite.prepare(`DELETE FROM ${table} WHERE ${predicates.join(" AND ")}`)
      .run(...primaryKeys.map((key) => sqliteValue(recordKey[key.name])));
  }

  return Object.freeze({
    upsert(input) { return sqlite.transaction(() => upsert(input))(); },
    remove(input) { return sqlite.transaction(() => remove(input))(); },
  });
}
