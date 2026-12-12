import { createUserService } from "../application/userService.js";
import { createAuthService } from "../application/authService.js";
import { createSequelizeUserRepository } from "./sequelizeUserRepository.js";
import { createSequelizeAuthSessionRepository } from "./sequelizeAuthSessionRepository.js";
import { createRedisSessionStore } from "./redisSessionStore.js";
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
import { createInMemoryAccessTokenRegistry } from "./inMemoryAccessTokenRegistry.js";
export function createIdentityRuntime({ supabase, neon = null, redis, jwtSecret, sessionTtlSeconds = 86400, databaseRuntime = null, sqliteConnection = null } = {}) {
  if (!supabase || !redis) throw new TypeError("The configured identity database (Neon) and Redis must be connected to enable authentication.");
  const models = registerAuthModels(supabase);
  const userRepository = createSequelizeUserRepository({ User: models.User, databaseRuntime, sqliteConnection, primaryDatabase: "neon" });
  const sessionRepository = createSequelizeAuthSessionRepository({ AuthSession: models.AuthSession, databaseRuntime, sqliteConnection, primaryDatabase: "neon" });
  const sessionStore = createRedisSessionStore({ redis });
  const tokenService = createJwtTokenService({ secret: jwtSecret });
  const authService = createAuthService({ userRepository, sessionRepository, sessionStore, passwordVerifier: verifyPassword, tokenService, sessionTtlSeconds });
  const syncAccessTokens = createInMemoryAccessTokenRegistry();
  const authenticate = createAuthMiddleware({
    tokenService, sessionStore, sessionRepository,
    onAuthenticated: (entry) => syncAccessTokens.set(entry),
  });
  const userService = createUserService({ repository: userRepository, passwordHasher: password => bcrypt.hash(password, 12) });
  const permissionRepository = createSequelizePermissionRepository(models);
  const authorizationService = createAuthorizationService({ permissionRepository });
  const authorizationRouter = createAuthorizationRouter({ authorizationService, authenticate });
  const identityRouter = createIdentityRouter({
    authService, userService, authenticate,
    onSessionRevoked: (sessionId) => syncAccessTokens.revokeSession(sessionId),
    onOtherSessionsRevoked: (userId, currentSessionId) => syncAccessTokens.revokeOtherSessions(userId, currentSessionId),
  });
  const identityController = createIdentityController({ authService, userService });
  const adminUsersRouter = createAdminUsersRouter({ authenticate, authorizationService, identityController });
  const workspaceModels = neon ? registerAuthModels(neon) : null;
  const workspaceRuntime = workspaceModels
    ? createWorkspaceRuntime({ neon, userModel: workspaceModels.User, authenticate, authorizationService, databaseRuntime, sqliteConnection })
    : null;
  return Object.freeze({
    models, userService, authService, authenticate, authorizationService,
    syncAccessTokens,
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
