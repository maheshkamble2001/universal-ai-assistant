
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Umzug, SequelizeStorage } from "umzug";

import sequelize from "../config/database.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrator = new Umzug({
  migrations: {
    glob: path.join(__dirname, "*.migration.js"),
  },
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({
    sequelize,
    tableName: "SequelizeMeta",
  }),
  logger: console,
});

export async function runMigrations() {
  return migrator.up();
}

export async function getPendingMigrations() {
  return migrator.pending();
}

export default migrator;
