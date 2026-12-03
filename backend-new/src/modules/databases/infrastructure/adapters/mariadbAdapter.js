import { createSequelizeAdapter } from "./sequelizeAdapterFactory.js";

export const createMariadbAdapter = createSequelizeAdapter({
  dialect: "mariadb",
  adapterName: "mariadb",
});
