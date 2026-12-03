import "dotenv/config";
import { createApp } from "./app/app.js";
const port = Number(process.env.PORT || 5001);
const server = createApp().listen(port, () => console.info(`New backend scaffold listening on ${port}`));
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close());
