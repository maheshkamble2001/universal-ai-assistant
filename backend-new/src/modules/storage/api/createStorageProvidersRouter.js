import { Router } from "express";

/** Read-only provider status endpoint; credentials and native paths are never returned. */
export function createStorageProvidersRouter({ authenticate, storageRuntime } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Storage authentication middleware is required.");
  if (!storageRuntime || typeof storageRuntime.listProviders !== "function" || typeof storageRuntime.health !== "function") {
    throw new TypeError("Storage runtime is required.");
  }
  const router = Router();
  router.use(authenticate);
  router.get("/", async (_req, res) => {
    const [providers, health] = await Promise.all([
      Promise.resolve(storageRuntime.listProviders()),
      storageRuntime.health(),
    ]);
    return res.json({
      success: true,
      data: {
        selectedProviderId: storageRuntime.providerManager.getDefaultProviderId(),
        providers,
        health,
      },
    });
  });
  return router;
}
