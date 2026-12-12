import { registerWorkspaceModels } from "./registerWorkspaceModels.js";
import { createSequelizeWorkspaceRepository } from "./sequelizeWorkspaceRepository.js";
import { createWorkspaceService } from "../application/workspaceService.js";
import { createWorkspaceRouter } from "../api/createWorkspaceRouter.js";
export function createWorkspaceRuntime({ supabase, userModel, authenticate, authorizationService, databaseRuntime = null, sqliteConnection = null } = {}) {
  if (!supabase || typeof authenticate !== "function" || !authorizationService) throw new TypeError("Supabase, authentication and authorization dependencies are required.");
  const User = userModel || supabase.models.User;
  const models = registerWorkspaceModels(supabase, { User });
  const repository = createSequelizeWorkspaceRepository({ sequelize: supabase, ...models, User, databaseRuntime, sqliteConnection, primaryDatabase: "supabase" });
  const workspaceService = createWorkspaceService({ repository });
  const router = createWorkspaceRouter({ authenticate, authorizationService, workspaceService });
  return Object.freeze({ models, repository, workspaceService, router });
}
