import { Sequelize } from "sequelize";
import { registerApplicationModels } from "./models/registerApplicationModels.js";
import { registerAIModelManagementModels } from "../modules/provider-management/infrastructure/registerAIModelManagementModels.js";
import { registerProviderRegistryModels } from "../modules/provider-registry/infrastructure/registerProviderRegistryModels.js";
import { registerTaskCollectionModels } from "../modules/task-collections/infrastructure/registerTaskCollectionModels.js";
import { registerNotificationModels } from "../modules/notifications/infrastructure/registerNotificationModels.js";

const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;

function sqliteType(attribute) {
  const key = String(attribute.type?.key || attribute.type || "").toUpperCase();
  if (key.includes("INT") || key === "BIGINT") return "INTEGER";
  if (key.includes("BOOL")) return "INTEGER";
  if (key.includes("REAL") || key.includes("FLOAT") || key.includes("DOUBLE")) return "REAL";
  if (key.includes("DECIMAL") || key.includes("NUMERIC")) return "NUMERIC";
  if (key.includes("BLOB")) return "BLOB";
  return "TEXT";
}

function defaultSql(attribute) {
  const value = attribute.defaultValue;
  if (value === undefined || value === null) return null;
  if (typeof value === "function") {
    return value.name?.toUpperCase() === "NOW" ? "CURRENT_TIMESTAMP" : null;
  }
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return String(value);
  if (typeof value === "object") {
    if (value.constructor?.name === "Literal") return null;
    return "'" + JSON.stringify(value).replaceAll("'", "''") + "'";
  }
  if (typeof value === "string") return "'" + value.replaceAll("'", "''") + "'";
  return null;
}

function modelTableName(model) {
  const value = model.getTableName();
  return typeof value === "string" ? value : value.tableName;
}

function createTableSql(model) {
  const attributes = model.getAttributes();
  const entries = Object.entries(attributes);
  const primary = entries.filter(([, attribute]) => attribute.primaryKey);
  const parts = entries.map(([name, attribute]) => {
    const column = attribute.field || name;
    const pieces = [quote(column), sqliteType(attribute)];
    const auto = attribute.autoIncrement && primary.length === 1;
    if (auto && sqliteType(attribute) === "INTEGER") {
      pieces.push("PRIMARY KEY AUTOINCREMENT");
    } else if (!attribute.allowNull) {
      // SQLite rowid tables can otherwise permit NULL in non-INTEGER primary keys.
      pieces.push("NOT NULL");
    }
    const fallback = defaultSql(attribute);
    if (fallback !== null && !auto) pieces.push("DEFAULT", fallback);
    if (attribute.unique === true) pieces.push("UNIQUE");
    return pieces.join(" ");
  });
  if (primary.length > 1) {
    parts.push(`PRIMARY KEY (${primary.map(([name, attribute]) => quote(attribute.field || name)).join(", ")})`);
  } else if (primary.length === 1 && !primary[0][1].autoIncrement) {
    parts[entries.findIndex(([name]) => name === primary[0][0])] += " PRIMARY KEY";
  }
  return `CREATE TABLE IF NOT EXISTS ${quote(modelTableName(model))} (${parts.join(", ")})`;
}

/**
 * Additively creates SQLite tables for every registered application model.
 * Existing rows and existing columns are never dropped, rewritten, or truncated.
 */
export function ensureApplicationSqliteSchema(db, modelGroups) {
  if (!db || typeof db.exec !== "function" || !modelGroups) {
    throw new TypeError("A SQLite connection and registered model groups are required.");
  }
  const models = [
    ...Object.values(modelGroups.neon || {}),
    ...Object.values(modelGroups.prisma || {}),
    ...Object.values(modelGroups.supabase || {}).flatMap((value) => (
      value && typeof value === "object" && !value.getAttributes
        ? Object.values(value)
        : [value]
    )),
  ].filter((model) => model && typeof model.getAttributes === "function");

  const createdTables = [];
  const addedColumns = [];
  const skippedColumns = [];

  db.transaction(() => {
    for (const model of models) {
      const table = modelTableName(model);
      db.exec(createTableSql(model));
      const existing = new Set(db.pragma(`table_info(${quote(table)})`).map((column) => column.name));
      if (existing.size === 0) throw new Error(`SQLite schema creation failed for ${table}.`);
      if (existing.size === Object.keys(model.getAttributes()).length) createdTables.push(table);

      for (const [name, attribute] of Object.entries(model.getAttributes())) {
        const column = attribute.field || name;
        if (existing.has(column)) {
          skippedColumns.push(`${table}.${column}`);
          continue;
        }
        const fallback = defaultSql(attribute);
        if (!attribute.allowNull && fallback === null && !attribute.primaryKey) {
          throw Object.assign(
            new Error(`Cannot safely add required column ${table}.${column} without a default.`),
            { code: "SQLITE_SCHEMA_REQUIRED_COLUMN_UNSAFE", table, column },
          );
        }
        const definition = [quote(column), sqliteType(attribute)];
        if (!attribute.allowNull && !attribute.primaryKey) definition.push("NOT NULL");
        if (fallback !== null) definition.push("DEFAULT", fallback);
        db.exec(`ALTER TABLE ${quote(table)} ADD COLUMN ${definition.join(" ")}`);
        existing.add(column);
        addedColumns.push(`${table}.${column}`);
      }
    }
  })();

  return {
    modelCount: models.length,
    tableCount: new Set(models.map(modelTableName)).size,
    createdOrExistingTables: createdTables,
    addedColumns,
    skippedExistingColumns: skippedColumns.length,
  };
}

export function registerSqliteBackupModels() {
  // Sequelize is used only as a model-definition registry here; no PostgreSQL
  // connection is opened and no remote database is queried.
  const options = { logging: false, dialect: "postgres" };
  const neon = new Sequelize("postgres://schema:only@127.0.0.1/schema", options);
  const prisma = new Sequelize("postgres://schema:only@127.0.0.1/schema", options);
  const supabase = new Sequelize("postgres://schema:only@127.0.0.1/schema", options);
  try {
    const application = registerApplicationModels({ neon, prisma, supabase });
    const managedAI = registerAIModelManagementModels(prisma);
    const providerRegistry = registerProviderRegistryModels(prisma);
    const taskCollections = registerTaskCollectionModels(supabase);
    const notifications = registerNotificationModels(supabase);
    return {
      neon: application.neon,
      prisma: { ...application.prisma, ...managedAI, ...providerRegistry },
      supabase: { ...application.supabase, taskCollections, notifications },
    };
  } finally {
    // Model metadata remains usable after closing; avoid leaving idle handles.
    void Promise.all([neon.close(), prisma.close(), supabase.close()]);
  }
}

export function initializeApplicationSqliteSchema(db) {
  const models = registerSqliteBackupModels();
  return ensureApplicationSqliteSchema(db, models);
}
