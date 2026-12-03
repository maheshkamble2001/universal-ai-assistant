import { createSequelizeAdapter } from "./sequelizeAdapterFactory.js";

export const createMysqlAdapter = createSequelizeAdapter({
  dialect: "mysql",
  adapterName: "mysql",
});
