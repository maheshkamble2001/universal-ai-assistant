import { createApp } from "./app/app.js";

const port = Number(process.env.PORT || 5001);
const app = createApp();
const server = app.listen(port, () => {
  console.info(`New backend scaffold listening on port ${port}`);
});

const shutdown = (signal) => {
  console.info(`Received ${signal}; closing new backend scaffold.`);
  server.close((error) => {
    if (error) {
      console.error("Shutdown failed:", error);
      process.exitCode = 1;
    }
  });
};
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
