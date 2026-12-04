import {createUserService} from "../application/userService.js";
import {createAuthService} from "../application/authService.js";
import {createSequelizeUserRepository} from "./sequelizeUserRepository.js";
import {createSequelizeAuthSessionRepository} from "./sequelizeAuthSessionRepository.js";
import {createRedisSessionStore} from "./redisSessionStore.js";
import {verifyPassword} from "./passwordVerifier.js";
import {createJwtTokenService} from "./jwtTokenService.js";
import {registerAuthModels} from "./registerAuthModels.js";
import {createAuthMiddleware} from "../api/createAuthMiddleware.js";
import {createIdentityRouter} from "../api/createIdentityRouter.js";
import bcrypt from "bcrypt";
export function createIdentityRuntime({neon,redis,jwtSecret,sessionTtlSeconds=86400}={}){
 if(!neon||!redis)throw new TypeError("Neon and Redis must be connected to enable authentication.");
 const models=registerAuthModels(neon);
 const userRepository=createSequelizeUserRepository({User:models.User});
 const sessionRepository=createSequelizeAuthSessionRepository({AuthSession:models.AuthSession});
 const sessionStore=createRedisSessionStore({redis});
 const tokenService=createJwtTokenService({secret:jwtSecret});
 const authService=createAuthService({userRepository,sessionRepository,sessionStore,passwordVerifier:verifyPassword,tokenService,sessionTtlSeconds});
 const authenticate=createAuthMiddleware({tokenService,sessionStore});
 return Object.freeze({models,userService:createUserService({repository:userRepository,passwordHasher:password=>bcrypt.hash(password,12)}),authService,authenticate,router:createIdentityRouter({authService,authenticate})});
}
