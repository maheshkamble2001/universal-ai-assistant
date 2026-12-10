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
  router.get("/ai-autonomy/settings", async (req, res) => {
    try {
      const settings = await aiAutonomyRepository.getForUser(req.auth?.userId);
      return res.status(200).json({
        success: true,
        data: settings || { enabled: false, actions: {} },
      });
    } catch (error) {
      logger?.error?.("task.ai_autonomy.settings_read_failed", { code: error?.code || "SETTINGS_READ_FAILED" });
      return res.status(500).json({ success: false, code: "AI_AUTONOMY_SETTINGS_READ_FAILED", message: "Unable to load AI autonomy settings." });
    }
  });
  router.patch("/ai-autonomy/settings", async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
      const allowed = new Set(["enabled", "actions"]);
      if (Object.keys(body).some(key => !allowed.has(key))) {
        return res.status(400).json({ success: false, code: "AI_AUTONOMY_SETTINGS_INVALID", message: "Only enabled and actions settings can be updated." });
      }
      const current = await aiAutonomyRepository.getForUser(req.auth?.userId) || { enabled: false, actions: {} };
      const enabled = Object.prototype.hasOwnProperty.call(body, "enabled") ? body.enabled : current.enabled;
      if (typeof enabled !== "boolean") {
        return res.status(400).json({ success: false, code: "AI_AUTONOMY_SETTINGS_INVALID", message: "enabled must be a boolean." });
      }
      const incoming = Object.prototype.hasOwnProperty.call(body, "actions") ? body.actions : current.actions;
      if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
        return res.status(400).json({ success: false, code: "AI_AUTONOMY_SETTINGS_INVALID", message: "actions must be an object." });
      }
      const actionKeys = ["create", "update", "delete", "createRequiresConfirmation", "updateRequiresConfirmation", "deleteRequiresConfirmation"];
      if (Object.keys(incoming).some(key => !actionKeys.includes(key)) || actionKeys.some(key => Object.prototype.hasOwnProperty.call(incoming, key) && typeof incoming[key] !== "boolean")) {
        return res.status(400).json({ success: false, code: "AI_AUTONOMY_SETTINGS_INVALID", message: "Only supported action switches with boolean values are accepted." });
      }
      const actions = { ...current.actions, ...incoming };
      const saved = await aiAutonomyRepository.saveForUser(req.auth?.userId, { enabled, actions });
      return res.status(200).json({ success: true, message: "AI autonomy settings saved.", data: { enabled: saved.enabled, actions: saved.actions } });
    } catch (error) {
      logger?.error?.("task.ai_autonomy.settings_write_failed", { code: error?.code || "SETTINGS_WRITE_FAILED" });
      return res.status(500).json({ success: false, code: "AI_AUTONOMY_SETTINGS_WRITE_FAILED", message: "Unable to save AI autonomy settings." });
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
    taskRepository, taskService,
    tagRepository, tagService, tagAssignmentRepository, tagAssignmentService,
    router,
  });
}
