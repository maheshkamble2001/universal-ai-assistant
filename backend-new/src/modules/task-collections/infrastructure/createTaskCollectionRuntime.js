import { Router } from "express";
import { registerTaskCollectionModels } from "./registerTaskCollectionModels.js";
import { createSequelizeTaskCollectionRepository } from "./sequelizeTaskCollectionRepository.js";
import { createTaskCollectionService } from "../application/taskCollectionService.js";
import { createTaskCollectionRouter } from "../api/createTaskCollectionRouter.js";
import { createSequelizeTaskTaxonomyRepository } from "./sequelizeTaskTaxonomyRepository.js";
import { createTaskTaxonomyService } from "../application/taskTaxonomyService.js";
import { createTaskTaxonomyRouter } from "../api/createTaskTaxonomyRouter.js";
import { createSequelizeTaskRepository } from "./sequelizeTaskRepository.js";
import { createTaskService } from "../application/taskService.js";
import { createTaskRouter } from "../api/createTaskRouter.js";
import { createSequelizeTaskTagRepository } from "./sequelizeTaskTagRepository.js";
import { createTaskTagService } from "../application/taskTagService.js";
import { createTaskTagRouter } from "../api/createTaskTagRouter.js";
import { createSequelizeTaskTagAssignmentRepository } from "./sequelizeTaskTagAssignmentRepository.js";
import { createTaskTagAssignmentService } from "../application/taskTagAssignmentService.js";
import { createTaskTagAssignmentRouter } from "../api/createTaskTagAssignmentRouter.js";
import { createSequelizeTaskAIAutonomyRepository } from "./sequelizeTaskAIAutonomyRepository.js";
import { createAITaskActionExecutor } from "../application/createAITaskActionExecutor.js";

export function createTaskCollectionRuntime({ supabase, authenticate, authorizationService = null, logger = null } = {}) {
  if (!supabase || typeof authenticate !== "function") throw new TypeError("Supabase and authentication dependencies are required.");
  const models = registerTaskCollectionModels(supabase);
  const repository = createSequelizeTaskCollectionRepository(models);
  const service = createTaskCollectionService({ repository });
  const taxonomyRepository = createSequelizeTaskTaxonomyRepository(models);
  const taxonomyService = createTaskTaxonomyService({ repository: taxonomyRepository });
  const taskRepository = createSequelizeTaskRepository(models);
  const taskService = createTaskService({ repository: taskRepository });
  const tagRepository = createSequelizeTaskTagRepository(models);
  const tagService = createTaskTagService({ repository: tagRepository });
  const tagAssignmentRepository = createSequelizeTaskTagAssignmentRepository(models);
  const tagAssignmentService = createTaskTagAssignmentService({ repository: tagAssignmentRepository });
  const aiAutonomyRepository = createSequelizeTaskAIAutonomyRepository({
    TaskAIAutonomySetting: models.TaskAIAutonomySetting,
    TaskAIAuditLog: models.TaskAIAuditLog,
  });
  // The executor is exposed only when the real authorization service is injected.
  // Missing RBAC wiring keeps autonomous execution unavailable (fail closed).
  const aiTaskActionExecutor = authorizationService
    ? createAITaskActionExecutor({
        taskService,
        authorizationService,
        autonomySettingsRepository: aiAutonomyRepository,
        auditRepository: aiAutonomyRepository,
        logger,
      })
    : null;

  // Authenticate once at the module boundary; nested routers only define routes.
  const router = Router();
  router.use(authenticate);
  router.use(createTaskCollectionRouter({ service }));
  router.use(createTaskTaxonomyRouter({ service: taxonomyService }));
  router.use(createTaskRouter({ service: taskService }));
  router.use(createTaskTagRouter({ service: tagService }));
  router.use(createTaskTagAssignmentRouter({ service: tagAssignmentService }));

  return Object.freeze({
    models, repository, service,
    taxonomyRepository, taxonomyService,
    taskRepository, taskService,
    tagRepository, tagService, tagAssignmentRepository, tagAssignmentService,
    router,
  });
}
