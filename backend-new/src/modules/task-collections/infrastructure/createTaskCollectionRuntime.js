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
import { createTaskAutonomySettingsService } from "../application/taskAutonomySettingsService.js";
import { createAITaskActionPlanner } from "../application/createAITaskActionPlanner.js";
import { createAITaskStructurePlanner } from "../application/createAITaskStructurePlanner.js";
import { createSequelizeTaskContextRepository } from "./sequelizeTaskContextRepository.js";

export function createTaskCollectionRuntime({ supabase, authenticate, mainAIService = null, logger = null } = {}) {
  if (!supabase || typeof authenticate !== "function") throw new TypeError("Supabase and authentication dependencies are required.");
  const models = registerTaskCollectionModels(supabase);
  const repository = createSequelizeTaskCollectionRepository(models);
  const service = createTaskCollectionService({ repository });
  const taxonomyRepository = createSequelizeTaskTaxonomyRepository(models);
  const taxonomyService = createTaskTaxonomyService({ repository: taxonomyRepository });
  const taskRepository = createSequelizeTaskRepository(models);
  const taskService = createTaskService({ repository: taskRepository });
  const taskContextRepository = createSequelizeTaskContextRepository({ TaskContext: models.TaskContext });
  const tagRepository = createSequelizeTaskTagRepository(models);
  const tagService = createTaskTagService({ repository: tagRepository });
  const tagAssignmentRepository = createSequelizeTaskTagAssignmentRepository(models);
  const tagAssignmentService = createTaskTagAssignmentService({ repository: tagAssignmentRepository });
  const aiAutonomyRepository = createSequelizeTaskAIAutonomyRepository({
    TaskAIAutonomySetting: models.TaskAIAutonomySetting,
    TaskAIAuditLog: models.TaskAIAuditLog,
  });
  const autonomySettingsService = createTaskAutonomySettingsService({ repository: aiAutonomyRepository });
  // Management AI autonomy is governed by per-user autonomy settings.
  // Authentication and owner-scoped services remain mandatory for every mutation.
  const aiTaskActionExecutor = createAITaskActionExecutor({
    taskService,
    autonomySettingsRepository: aiAutonomyRepository,
    auditRepository: aiAutonomyRepository,
    logger,
  });
  const aiTaskActionPlanner = mainAIService
    ? createAITaskActionPlanner({ mainAIService, taskService, taxonomyService, actionExecutor: aiTaskActionExecutor })
    : null;
  const aiTaskStructurePlanner = mainAIService
    ? createAITaskStructurePlanner({
        mainAIService, collectionService: service, taxonomyService, taskService,
        autonomySettingsRepository: aiAutonomyRepository,
        auditRepository: aiAutonomyRepository, taskContextRepository, logger,
      })
    : null;

  // Authenticate once at the module boundary; nested routers only define routes.
  const router = Router();
  router.use(authenticate);
  router.get("/ai-autonomy/settings", async (req, res) => {
    try {
      const data = await autonomySettingsService.get(req.auth?.userId);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      const status = Number(error?.statusCode) || 500;
      logger?.error?.("task.ai_autonomy.settings_read_failed", { code: error?.code || "SETTINGS_READ_FAILED" });
      return res.status(status).json({ success: false, code: error?.code || "AI_AUTONOMY_SETTINGS_READ_FAILED", message: status < 500 ? error.message : "Unable to load AI autonomy settings." });
    }
  });
  router.post("/ai-actions", async (req, res) => {
    if (!aiTaskActionPlanner) {
      return res.status(503).json({ success: false, code: "AI_TASK_ACTIONS_UNAVAILABLE", message: "Main AI task actions are not available because Main AI is not ready." });
    }
    try {
      const result = await aiTaskActionPlanner.planAndExecute({
        instruction: req.body?.instruction,
        collectionId: req.body?.collectionId,
        actor: req.auth,
        requestId: req.requestId || null,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      const status = Number(error?.statusCode);
      const safeStatus = status >= 400 && status <= 599 ? status : 502;
      logger?.warn?.("task.ai_action.failed", { code: error?.code || "AI_TASK_ACTION_FAILED", userId: req.auth?.userId });
      return res.status(safeStatus).json({ success: false, code: error?.code || "AI_TASK_ACTION_FAILED", message: error?.message || "Main AI could not complete the task action." });
    }
  });
  router.post("/ai-structures/generate", async (req, res) => {
    if (!aiTaskStructurePlanner) {
      return res.status(503).json({ success: false, code: "AI_STRUCTURE_GENERATION_UNAVAILABLE", message: "AI structure generation is unavailable because Main AI is not ready." });
    }
    try {
      const result = await aiTaskStructurePlanner.generate({
        instruction: req.body?.instruction,
        actor: req.auth,
        requestId: req.requestId || null,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      const status = Number(error?.statusCode);
      const safeStatus = status >= 400 && status <= 599 ? status : 502;
      logger?.warn?.("task.ai_structure_generation.failed", { code: error?.code || "AI_STRUCTURE_GENERATION_FAILED", userId: req.auth?.userId, partialCollectionId: error?.partialCollectionId || null });
      return res.status(safeStatus).json({
        success: false,
        code: error?.code || "AI_STRUCTURE_GENERATION_FAILED",
        message: error?.message || "Main AI could not generate the collection structure.",
        ...(error?.partialCollectionId ? { partialCollectionId: error.partialCollectionId } : {}),
      });
    }
  });
  router.patch("/ai-autonomy/settings", async (req, res) => {
    try {
      const data = await autonomySettingsService.update(req.auth?.userId, req.body);
      return res.status(200).json({ success: true, message: "AI autonomy settings saved.", data: { enabled: data.enabled, actions: data.actions } });
    } catch (error) {
      const status = Number(error?.statusCode) || 500;
      logger?.error?.("task.ai_autonomy.settings_write_failed", { code: error?.code || "SETTINGS_WRITE_FAILED" });
      return res.status(status).json({ success: false, code: error?.code || "AI_AUTONOMY_SETTINGS_WRITE_FAILED", message: status < 500 ? error.message : "Unable to save AI autonomy settings." });
    }
  });
  router.use(createTaskCollectionRouter({ service }));
  router.use(createTaskTaxonomyRouter({ service: taxonomyService }));
  router.use(createTaskRouter({ service: taskService }));
  router.use(createTaskTagRouter({ service: tagService }));
  router.use(createTaskTagAssignmentRouter({ service: tagAssignmentService }));

  return Object.freeze({
    models, repository, service,
    taxonomyRepository, taxonomyService,
    taskRepository, taskService, taskContextRepository,
    tagRepository, tagService, tagAssignmentRepository, tagAssignmentService,
    aiAutonomyRepository, autonomySettingsService, aiTaskActionExecutor, aiTaskActionPlanner, aiTaskStructurePlanner,
    router,
  });
}
