import { registerTaskCollectionModels } from "./registerTaskCollectionModels.js";
import { createSequelizeTaskCollectionRepository } from "./sequelizeTaskCollectionRepository.js";
import { createTaskCollectionService } from "../application/taskCollectionService.js";
import { createTaskCollectionRouter } from "../api/createTaskCollectionRouter.js";
import { createSequelizeTaskTaxonomyRepository } from "./sequelizeTaskTaxonomyRepository.js";
import { createTaskTaxonomyService } from "../application/taskTaxonomyService.js";
import { createTaskTaxonomyRouter } from "../api/createTaskTaxonomyRouter.js";

export function createTaskCollectionRuntime({ supabase, authenticate } = {}) {
  if (!supabase || typeof authenticate !== "function") throw new TypeError("Supabase and authentication dependencies are required.");
  const models = registerTaskCollectionModels(supabase);
  const repository = createSequelizeTaskCollectionRepository(models);
  const service = createTaskCollectionService({ repository });
  const taxonomyRepository = createSequelizeTaskTaxonomyRepository(models);
  const taxonomyService = createTaskTaxonomyService({ repository: taxonomyRepository });
  const router = createTaskCollectionRouter({ authenticate, service });
  const taxonomyRouter = createTaskTaxonomyRouter({ authenticate, service: taxonomyService });
  return Object.freeze({ models, repository, service, taxonomyRepository, taxonomyService, router, taxonomyRouter });
}
