import { createSequelizeAdapter } from "./sequelizeAdapterFactory.js";

export const createPostgresAdapter = createSequelizeAdapter({
  dialect: "postgres",
  adapterName: "postgres",
});
