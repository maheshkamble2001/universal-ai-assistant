import { createUserService } from "../application/userService.js";
import { createAuthService } from "../application/authService.js";
import { createSequelizeUserRepository } from "./sequelizeUserRepository.js";
import { createSequelizeAuthSessionRepository } from "./sequelizeAuthSessionRepository.js";
import { createRedisSessionStore } from "./redisSessionStore.js";
import { createRedisLoginAttemptStore } from "./redisLoginAttemptStore.js";
import { verifyPassword } from "./passwordVerifier.js";
import { createJwtTokenService } from "./jwtTokenService.js";
import { registerAuthModels } from "./registerAuthModels.js";
import { createAuthMiddleware } from "../api/createAuthMiddleware.js";
import { createIdentityRouter } from "../api/createIdentityRouter.js";
import { createIdentityController } from "../api/createIdentityController.js";
import { createAdminUsersRouter } from "../api/createAdminUsersRouter.js";
import { createAuthorizationService } from "../../authorization/application/authorizationService.js";
import { createSequelizePermissionRepository } from "../../authorization/infrastructure/sequelizePermissionRepository.js";
import { createAuthorizationRouter } from "../../authorization/api/createAuthorizationRouter.js";
import { createWorkspaceRuntime } from "../../workspaces/infrastructure/createWorkspaceRuntime.js";
import bcrypt from "bcrypt";
export function createIdentityRuntime({ supabase, neon = null, redis, jwtSecret, sessionTtlSeconds = 86400, logger = null, isProduction = process.env.NODE_ENV === "production" } = {}) {
  if (!supabase || !redis) throw new TypeError("Supabase and Redis must be connected to enable authentication.");
  const models = registerAuthModels(supabase);
  const userRepository = createSequelizeUserRepository({ User: models.User });
  const sessionRepository = createSequelizeAuthSessionRepository({ AuthSession: models.AuthSession });
  const sessionStore = createRedisSessionStore({ redis });
  const loginAttemptStore = createRedisLoginAttemptStore({ redis });
  const tokenService = createJwtTokenService({ secret: jwtSecret });
  const authService = createAuthService({ userRepository, sessionRepository, sessionStore, loginAttemptStore, passwordVerifier: verifyPassword, tokenService, sessionTtlSeconds, logger });
  const authenticate = createAuthMiddleware({ tokenService, sessionStore, sessionRepository, isProduction });
  const userService = createUserService({ repository: userRepository, passwordHasher: password => bcrypt.hash(password, 12) });
  const permissionRepository = createSequelizePermissionRepository(models);
  const authorizationService = createAuthorizationService({ permissionRepository });
  const authorizationRouter = createAuthorizationRouter({ authorizationService, authenticate });
  const identityRouter = createIdentityRouter({ authService, userService, authenticate, isProduction });
  const identityController = createIdentityController({ authService, userService, isProduction });
  const adminUsersRouter = createAdminUsersRouter({ authenticate, authorizationService, identityController });
  const workspaceModels = neon ? registerAuthModels(neon) : null;
  const workspaceRuntime = workspaceModels
    ? createWorkspaceRuntime({ neon, userModel: workspaceModels.User, authenticate, authorizationService })
    : null;
  return Object.freeze({
    models, userService, authService, authenticate, authorizationService,
    router: identityRouter, authorizationRouter, adminUsersRouter,
    adminWorkspacesRouter: workspaceRuntime?.router || null, workspaceRuntime,
    getSessionStats: async () => {
      const [databaseActiveSessions, redisStats] = await Promise.all([
        sessionRepository.countActive(),
        sessionStore.getStats(),
      ]);
      return {
        databaseActiveSessions,
        redisActiveSessions: redisStats.activeRedisSessions,
        checkedAt: new Date().toISOString(),
      };
    },
  });
}
