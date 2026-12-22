import {randomUUID} from "node:crypto";
import {CRYPTO_SESSION_TTL_MS,MAX_CRYPTO_SESSIONS} from "../domain/encryptionPolicy.js";

export function createInMemoryCryptoSessionStore({maxSessions=MAX_CRYPTO_SESSIONS}={}){
 if(!Number.isInteger(maxSessions)||maxSessions<1||maxSessions>MAX_CRYPTO_SESSIONS)throw new TypeError("maxSessions must be between 1 and MAX_CRYPTO_SESSIONS.");
 const sessions=new Map();
 function prune(now=Date.now()){
  for(const [id,record] of sessions){
   if(record.expiresAt<=now){record.key.fill(0);sessions.delete(id);}
  }
 }
 return Object.freeze({
  async create(key,ttl=CRYPTO_SESSION_TTL_MS,userId=null){
   if(!Buffer.isBuffer(key)||key.length!==32)throw new Error("Session key must be 32 bytes.");
   if(userId!==null&&(!Number.isSafeInteger(Number(userId))||Number(userId)<=0))throw new TypeError("Crypto session userId must be a positive safe integer or null.");
   const ownerId=userId===null?null:Number(userId);
   if(!Number.isFinite(ttl)||ttl<=0||ttl>CRYPTO_SESSION_TTL_MS)throw new Error("Crypto session TTL exceeds five minutes.");
   const now=Date.now();prune(now);
   if(sessions.size>=maxSessions){const error=new Error("The maximum number of active encrypted sessions has been reached.");error.code="CRYPTO_SESSION_LIMIT";throw error;}
   const id=randomUUID();sessions.set(id,{key:Buffer.from(key),userId:ownerId,expiresAt:now+ttl});
   return {sessionId:id,expiresAt:now+ttl};
  },
  async getSession(id){
   if(typeof id!=="string"||!id)return null;
   prune();const record=sessions.get(id);return record?{key:Buffer.from(record.key),userId:record.userId}:null;
  },
  async getStats(){
   prune();return {activeSessions:sessions.size,maximumSessions:maxSessions,ttlLimitMs:CRYPTO_SESSION_TTL_MS,checkedAt:new Date().toISOString(),storage:"in-memory"};
  },
  async delete(id){
   if(typeof id!=="string"||!id)return false;
   const record=sessions.get(id);if(!record)return false;
   record.key.fill(0);return sessions.delete(id);
  },
  async close(){for(const record of sessions.values())record.key.fill(0);sessions.clear();}
 });
}
