import {randomUUID} from "node:crypto";
import {normalizeEmail,assertMasterAdmin} from "../domain/userPolicy.js";
function authError(message,code="INVALID_CREDENTIALS",statusCode=401){return Object.assign(new Error(message),{code,statusCode});}
export function createAuthService({userRepository,sessionRepository,sessionStore,passwordVerifier,tokenService,sessionTtlSeconds=86400,clock=()=>new Date()}={}){
 if(!userRepository||typeof userRepository.findByEmail!=="function")throw new TypeError("A user repository is required.");
 if(!sessionRepository||typeof sessionRepository.create!=="function"||typeof sessionRepository.revoke!=="function")throw new TypeError("A session repository is required.");
 if(!sessionStore||typeof sessionStore.save!=="function"||typeof sessionStore.remove!=="function")throw new TypeError("A Redis session store is required.");
 if(typeof passwordVerifier!=="function"||!tokenService||typeof tokenService.sign!=="function")throw new TypeError("Password verifier and token service are required.");
 if(!Number.isInteger(sessionTtlSeconds)||sessionTtlSeconds<60||sessionTtlSeconds>604800)throw new TypeError("Session TTL must be between 60 seconds and 7 days.");
 return Object.freeze({
  async login({email,password}={}, {requireMasterAdmin=false}={}){
   let normalizedEmail;try{normalizedEmail=normalizeEmail(email);}catch{throw authError("Invalid email or password.");}
   if(typeof password!=="string"||!password||Buffer.byteLength(password,"utf8")>72)throw authError("Invalid email or password.");
   const user=await userRepository.findByEmail(normalizedEmail,{includePassword:true});
   if(!user||Number(user.is_active)!==1)throw authError("Invalid email or password.");
   const valid=await passwordVerifier(password,user.password_hash);
   if(!valid)throw authError("Invalid email or password.");
   if(requireMasterAdmin){try{assertMasterAdmin(user);}catch{throw authError("Master Admin access is required.","MASTER_ADMIN_REQUIRED",403);}}
   const sessionId=randomUUID(),now=clock(),expiresAt=new Date(now.getTime()+sessionTtlSeconds*1000).toISOString();
   const session={id:sessionId,userId:user.id,createdAt:now.toISOString(),expiresAt};
   await sessionRepository.create({id:sessionId,user_id:user.id,is_active:1,created_at:session.createdAt,expires_at:expiresAt,revoked_at:null});
   try{await sessionStore.save(sessionId,{userId:user.id,roleId:Number(user.role_id),isMasterAdmin:Number(user.is_master_admin)===1,expiresAt},sessionTtlSeconds);}
   catch(error){await sessionRepository.revoke(sessionId,now.toISOString()).catch(()=>{});throw Object.assign(new Error("Authentication service is temporarily unavailable."),{code:"SESSION_STORE_UNAVAILABLE",statusCode:503,cause:error});}
   const claims={sub:String(user.id),sid:sessionId,roleId:Number(user.role_id),isMasterAdmin:Number(user.is_master_admin)===1};
   let accessToken;try{accessToken=tokenService.sign(claims,{expiresIn:sessionTtlSeconds});}catch(error){await sessionRepository.revoke(sessionId,now.toISOString()).catch(()=>{});await sessionStore.remove(sessionId).catch(()=>{});throw error;}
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
