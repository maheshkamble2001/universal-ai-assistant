export const SUPPORTED_DATABASE_TYPES = Object.freeze([
  "mysql",
  "mariadb",
  "postgres",
  "mssql",
  "sqlite",
]);

export function isSupportedDatabaseType(value) {
  return SUPPORTED_DATABASE_TYPES.includes(String(value || "").trim().toLowerCase());
}
