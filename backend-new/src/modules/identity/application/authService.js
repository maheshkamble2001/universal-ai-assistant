import {randomUUID} from "node:crypto";
import {normalizeEmail,assertMasterAdmin} from "../domain/userPolicy.js";
function authError(message,code="INVALID_CREDENTIALS",statusCode=401){return Object.assign(new Error(message),{code,statusCode});}
function logAuthStep(event,details={}) {
 console.info("[AUTH LOGIN]",JSON.stringify({event,...details,at:new Date().toISOString()}));
}
export function createAuthService({userRepository,sessionRepository,sessionStore,passwordVerifier,tokenService,sessionTtlSeconds=86400,clock=()=>new Date()}={}){
 if(!userRepository||typeof userRepository.findByEmail!=="function")throw new TypeError("A user repository is required.");
 if(!sessionRepository||typeof sessionRepository.create!=="function"||typeof sessionRepository.revoke!=="function")throw new TypeError("A session repository is required.");
 if(!sessionStore||typeof sessionStore.save!=="function"||typeof sessionStore.remove!=="function")throw new TypeError("A Redis session store is required.");
 if(typeof passwordVerifier!=="function"||!tokenService||typeof tokenService.sign!=="function")throw new TypeError("Password verifier and token service are required.");
 if(!Number.isInteger(sessionTtlSeconds)||sessionTtlSeconds<60||sessionTtlSeconds>604800)throw new TypeError("Session TTL must be between 60 seconds and 7 days.");
 return Object.freeze({
  async login({email,password}={}, {requireMasterAdmin=false}={}){
   logAuthStep("request.received",{requireMasterAdmin});
   let normalizedEmail;
   try{normalizedEmail=normalizeEmail(email);}
   catch{logAuthStep("validation.failed",{field:"email"});throw authError("Invalid email or password.");}
   if(typeof password!=="string"||!password||Buffer.byteLength(password,"utf8")>72){
    logAuthStep("validation.failed",{field:"password"});
    throw authError("Invalid email or password.");
   }
   logAuthStep("validation.succeeded");
   logAuthStep("user_lookup.started");
   let user;
   try{user=await userRepository.findByEmail(normalizedEmail,{includePassword:true});}
   catch(error){logAuthStep("user_lookup.failed",{code:error?.code||"USER_LOOKUP_FAILED"});throw error;}
   if(!user){logAuthStep("user_lookup.not_found");throw authError("Invalid email or password.");}
   logAuthStep("user_lookup.found",{userId:user.id});
   if(Number(user.is_active)!==1){
    logAuthStep("account.inactive",{userId:user.id});
    throw authError("Invalid email or password.");
   }
   logAuthStep("password_verification.started",{userId:user.id});
   const valid=await passwordVerifier(password,user.password_hash);
   if(!valid){
    logAuthStep("password_verification.failed",{userId:user.id});
    throw authError("Invalid email or password.");
   }
   logAuthStep("password_verification.succeeded",{userId:user.id});
   if(requireMasterAdmin){
    logAuthStep("master_admin_check.started",{userId:user.id});
    try{assertMasterAdmin(user);logAuthStep("master_admin_check.succeeded",{userId:user.id});}
    catch{logAuthStep("master_admin_check.failed",{userId:user.id});throw authError("Master Admin access is required.","MASTER_ADMIN_REQUIRED",403);}
   }
   const sessionId=randomUUID(),now=clock(),expiresAt=new Date(now.getTime()+sessionTtlSeconds*1000).toISOString();
   const session={id:sessionId,userId:user.id,createdAt:now.toISOString(),expiresAt};
   logAuthStep("database_session_create.started",{userId:user.id});
   try{
    await sessionRepository.create({id:sessionId,user_id:user.id,is_active:1,created_at:session.createdAt,expires_at:expiresAt,revoked_at:null});
    logAuthStep("database_session_create.succeeded",{userId:user.id});
   }catch(error){logAuthStep("database_session_create.failed",{userId:user.id,code:error?.code||"SESSION_DATABASE_WRITE_FAILED"});throw error;}
   try{
    logAuthStep("redis_session_save.started",{userId:user.id});
    await sessionStore.save(sessionId,{userId:user.id,roleId:Number(user.role_id),isMasterAdmin:Number(user.is_master_admin)===1,expiresAt},sessionTtlSeconds);
    logAuthStep("redis_session_save.succeeded",{userId:user.id});
   }catch(error){
    logAuthStep("redis_session_save.failed",{userId:user.id,code:error?.code||"REDIS_SESSION_SAVE_FAILED"});
    await sessionRepository.revoke(sessionId,now.toISOString()).catch(()=>{});
    throw Object.assign(new Error("Authentication service is temporarily unavailable."),{code:"SESSION_STORE_UNAVAILABLE",statusCode:503,cause:error});
   }
   const claims={sub:String(user.id),sid:sessionId,roleId:Number(user.role_id),isMasterAdmin:Number(user.is_master_admin)===1};
   let accessToken;
   try{
    logAuthStep("jwt_sign.started",{userId:user.id});
    accessToken=tokenService.sign(claims,{expiresIn:sessionTtlSeconds});
    logAuthStep("jwt_sign.succeeded",{userId:user.id});
   }catch(error){
    logAuthStep("jwt_sign.failed",{userId:user.id,code:error?.code||"JWT_SIGN_FAILED"});
    await sessionRepository.revoke(sessionId,now.toISOString()).catch(()=>{});
    await sessionStore.remove(sessionId).catch(()=>{});
    throw error;
   }
   logAuthStep("login.succeeded",{userId:user.id,roleId:Number(user.role_id),isMasterAdmin:Number(user.is_master_admin)===1});
   return {accessToken,tokenType:"Bearer",expiresAt,user:{id:user.id,name:user.full_name,email:user.email,roleId:Number(user.role_id),isMasterAdmin:Number(user.is_master_admin)===1}};
  },
  async logout(sessionId){if(!sessionId)return false;const now=clock().toISOString();await sessionRepository.revoke(sessionId,now);await sessionStore.remove(sessionId).catch(()=>{});return true;},
  async listSessions(userId,currentSessionId){
   if(typeof sessionRepository.listActiveForUser!=="function")throw new Error("Session listing is not supported by this repository.");
   const now=clock().getTime();
   const sessions=await sessionRepository.listActiveForUser(userId);
   return sessions.filter(session=>{const expiry=Date.parse(session.expires_at);return Number.isFinite(expiry)&&expiry>now;})
    .map(session=>({...session,is_current:session.id===currentSessionId?1:0}));
  },
  async revokeOtherSessions(userId,currentSessionId){
   if(typeof sessionRepository.revokeOthers!=="function")throw new Error("Session revocation is not supported by this repository.");
   const now=clock().toISOString();
   const ids=await sessionRepository.revokeOthers(userId,currentSessionId,now);
   // Database revocation is authoritative; Redis cleanup is best-effort.\n   await Promise.allSettled(ids.map(id=>sessionStore.remove(id)));
   return {revokedCount:ids.length};
  }
 });
}
