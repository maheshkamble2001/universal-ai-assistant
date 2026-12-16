import { Router } from "express";
import { createClassificationController } from "./createClassificationController.js";

export function createClassificationRouter({ authenticate, service, typeRegistryRouter = null, managementRouter = null } = {}) {
  if (typeof authenticate !== "function") throw new TypeError("Authentication middleware is required.");
  const router = Router();
  const controller = createClassificationController({ service });
  router.use(authenticate);
  if (typeRegistryRouter) router.use("/types", typeRegistryRouter);
  if (managementRouter) router.use("/managements", managementRouter);
  router.get("/type-candidates", controller.listCandidates);
  router.post("/type-candidates", controller.createCandidate);
  router.get("/type-candidates/groups", controller.groupCandidates);
  router.get("/type-candidates/:id/overlaps", controller.detectCandidateOverlaps);
  router.patch("/type-candidates/:id/review", controller.reviewCandidate);
  router.get("/:type", controller.list);
  router.post("/:type", controller.create);
  router.get("/:type/:id/task-links", controller.listTaskLinks);
  router.get("/:type/:id", controller.get);
  router.patch("/:type/:id", controller.update);
  router.delete("/:type/:id", controller.archive);
  return router;
}
