import { registerWorkspaceModels } from "./registerWorkspaceModels.js";
import { createSequelizeWorkspaceRepository } from "./sequelizeWorkspaceRepository.js";
import { createWorkspaceService } from "../application/workspaceService.js";
import { createWorkspaceRouter } from "../api/createWorkspaceRouter.js";
export function createWorkspaceRuntime({ neon, userModel, authenticate, authorizationService, databaseRuntime = null, sqliteConnection = null } = {}) {
  if (!neon || typeof authenticate !== "function" || !authorizationService) throw new TypeError("Neon, authentication and authorization dependencies are required.");
  const User = userModel || neon.models.User;
  const models = registerWorkspaceModels(neon, { User });
  const repository = createSequelizeWorkspaceRepository({ sequelize: neon, ...models, User, databaseRuntime, sqliteConnection, primaryDatabase: "neon" });
  const workspaceService = createWorkspaceService({ repository });
  const router = createWorkspaceRouter({ authenticate, authorizationService, workspaceService });
  return Object.freeze({ models, repository, workspaceService, router });
}
