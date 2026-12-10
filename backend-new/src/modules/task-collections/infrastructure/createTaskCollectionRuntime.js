import { registerTaskCollectionModels } from "./registerTaskCollectionModels.js";
import { createSequelizeTaskCollectionRepository } from "./sequelizeTaskCollectionRepository.js";
import { createTaskCollectionService } from "../application/taskCollectionService.js";
import { createTaskCollectionRouter } from "../api/createTaskCollectionRouter.js";

export function createTaskCollectionRuntime({ supabase, authenticate } = {}) {
  if (!supabase || typeof authenticate !== "function") {
    throw new TypeError("Supabase and authentication dependencies are required.");
  }
  const models = registerTaskCollectionModels(supabase);
  const repository = createSequelizeTaskCollectionRepository(models);
  const service = createTaskCollectionService({ repository });
  const router = createTaskCollectionRouter({ authenticate, service });
  return Object.freeze({ models, repository, service, router });
}
