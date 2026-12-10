import { registerClassificationModels } from "../../../database/models/registerClassificationModels.js";
import { createClassificationRepository } from "./createClassificationRepository.js";
import { createClassificationService } from "../application/classificationService.js";
import { createClassificationRouter } from "../api/createClassificationRouter.js";

export function createClassificationRuntime({ supabase, authenticate } = {}) {
  if (!supabase || typeof authenticate !== "function") throw new TypeError("Supabase and authentication dependencies are required.");
  const models = registerClassificationModels(supabase);
  const repository = createClassificationRepository({ models });
  const service = createClassificationService({ repository });
  const router = createClassificationRouter({ authenticate, service });
  return Object.freeze({ models, repository, service, router });
}
