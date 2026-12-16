import { registerClassificationModels } from "../../../database/models/registerClassificationModels.js";
import { createClassificationRepository } from "./createClassificationRepository.js";
import { createClassificationService } from "../application/classificationService.js";
import { createClassificationRouter } from "../api/createClassificationRouter.js";
import { createClassificationTypeRegistryRepository } from "./classificationTypeRegistryRepository.js";
import { createClassificationTypeRegistryService } from "../application/classificationTypeRegistryService.js";
import { createClassificationTypeRegistryRouter } from "../api/createClassificationTypeRegistryRouter.js";
import { createClassificationManagementRepository } from "./classificationManagementRepository.js";
import { createClassificationManagementService } from "../application/classificationManagementService.js";
import { createClassificationManagementRouter } from "../api/createClassificationManagementRouter.js";

export function createClassificationRuntime({ supabase, authenticate, mainAIService = null, progressService = null, activityService = null, logger = null } = {}) {
  if (!supabase || typeof authenticate !== "function") throw new TypeError("Supabase and authentication dependencies are required.");
  const models = registerClassificationModels(supabase);
  // Task Collection runtime is initialized first and registers this model on the
  // same Sequelize connection. Keep the link check optional for isolated runtimes.
  const repository = createClassificationRepository({
    models: {
      ...models,
      taskClassificationLinks: supabase.models?.TaskClassificationLink || null,
      tasks: supabase.models?.Task || null,
      taskCollections: supabase.models?.TaskCollection || null,
    },
  });
  const service = createClassificationService({ repository });
  const typeRegistryRepository = createClassificationTypeRegistryRepository({ Model: models.typeRegistry, ValuesModel: models.typeValues });
  const managementRepository = createClassificationManagementRepository({ Model: models.managementRegistry });
  const typeRegistryService = createClassificationTypeRegistryService({ repository: typeRegistryRepository, mainAIService, legacyService: service, managementRepository, activityService });
  const typeRegistryRouter = createClassificationTypeRegistryRouter({ authenticate, service: typeRegistryService, progressService, logger });
  const managementService = createClassificationManagementService({ repository: managementRepository, typeRegistryRepository, mainAIService, activityService });
  const managementRouter = createClassificationManagementRouter({ authenticate, service: managementService, progressService, logger });
  const router = createClassificationRouter({ authenticate, service, typeRegistryRouter, managementRouter });
  return Object.freeze({ models, repository, service, typeRegistryRepository, typeRegistryService, managementRepository, managementService, router });
}
