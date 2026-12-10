import { createSequelizeAdapter } from "./sequelizeAdapterFactory.js";

export const createMssqlAdapter = createSequelizeAdapter({
  dialect: "mssql",
  adapterName: "mssql",
});
