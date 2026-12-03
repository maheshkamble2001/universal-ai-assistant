import express from "express";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Universal AI Assistant new backend scaffold is running.",
      mode: "parallel-scaffold",
      timestamp: new Date().toISOString(),
    });
  });
  return app;
}
