import {randomUUID,createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {CRYPTO_SESSION_TTL_MS,MAX_CRYPTO_SESSIONS} from "../domain/encryptionPolicy.js";
const CREATE_SESSION_SCRIPT=`
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", ARGV[1])
if redis.call("ZCARD", KEYS[1]) >= tonumber(ARGV[2]) then return 0 end
redis.call("SET", KEYS[2], ARGV[5], "PX", ARGV[3])
redis.call("ZADD", KEYS[1], tonumber(ARGV[1]) + tonumber(ARGV[3]), ARGV[4])
redis.call("PEXPIRE", KEYS[1], ARGV[3])
return 1
`;
function masterKeyCheck(key){if(!Buffer.isBuffer(key)||key.length!==32)throw new TypeError("A 32-byte ENCRYPTION_KEY is required to protect Redis session keys.");}
function ownerAad(id,userId){return Buffer.from(`${id}:${userId===null?"anonymous":String(userId)}`,"utf8");}
function seal(key,masterKey,id,userId){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",masterKey,iv);cipher.setAAD(ownerAad(id,userId));const ciphertext=Buffer.concat([cipher.update(key),cipher.final()]);return {userId,iv:iv.toString("base64url"),ciphertext:ciphertext.toString("base64url"),tag:cipher.getAuthTag().toString("base64url")};}
function unseal(record,masterKey,id){if(record.userId!==null&&(!Number.isSafeInteger(record.userId)||record.userId<=0))return null;const decipher=createDecipheriv("aes-256-gcm",masterKey,Buffer.from(record.iv,"base64url"));decipher.setAAD(ownerAad(id,record.userId));decipher.setAuthTag(Buffer.from(record.tag,"base64url"));const key=Buffer.concat([decipher.update(Buffer.from(record.ciphertext,"base64url")),decipher.final()]);if(key.length!==32){key.fill(0);return null;}return key;}
export function createRedisCryptoSessionStore({redis,masterKey,prefix="crypto:session:",maxSessions=MAX_CRYPTO_SESSIONS}={}){
 if(!redis)throw new TypeError("A connected Redis client is required.");masterKeyCheck(masterKey);
 if(!Number.isInteger(maxSessions)||maxSessions<1||maxSessions>MAX_CRYPTO_SESSIONS)throw new TypeError("maxSessions must be between 1 and MAX_CRYPTO_SESSIONS.");
 const indexKey=prefix+"index";
 return Object.freeze({
  async create(key,ttl=CRYPTO_SESSION_TTL_MS,userId=null){
   if(!Buffer.isBuffer(key)||key.length!==32)throw new Error("Session key must be 32 bytes.");
   if(userId!==null&&(!Number.isSafeInteger(Number(userId))||Number(userId)<=0))throw new TypeError("Crypto session userId must be a positive safe integer or null.");
   const ownerId=userId===null?null:Number(userId);
   if(!Number.isFinite(ttl)||ttl<=0||ttl>CRYPTO_SESSION_TTL_MS)throw new Error("Crypto session TTL exceeds five minutes.");
   const id=randomUUID(),sessionKey=prefix+id,stored=JSON.stringify(seal(key,masterKey,id,ownerId));
   const created=await redis.eval(CREATE_SESSION_SCRIPT,2,indexKey,sessionKey,Date.now(),maxSessions,ttl,id,stored);
   if(Number(created)!==1){const error=new Error("The maximum number of active encrypted sessions has been reached.");error.code="CRYPTO_SESSION_LIMIT";throw error;}
   return {sessionId:id,expiresAt:Date.now()+ttl};
  },
  async getSession(id){
   if(typeof id!=="string"||!id)return null;const raw=await redis.get(prefix+id);if(!raw)return null;
   try{const record=JSON.parse(raw);if(!record||!("userId" in record)||typeof record.iv!=="string"||typeof record.ciphertext!=="string"||typeof record.tag!=="string")return null;const key=unseal(record,masterKey,id);return key?{key,userId:record.userId}:null;}catch{return null;}
  },
  async getStats(){const now=Date.now();await redis.zremrangebyscore(indexKey,"-inf",now);return {activeSessions:await redis.zcard(indexKey),maximumSessions:maxSessions,ttlLimitMs:CRYPTO_SESSION_TTL_MS,checkedAt:new Date().toISOString()};},
  async delete(id){if(typeof id!=="string"||!id)return false;const removed=await redis.del(prefix+id);await redis.zrem(indexKey,id);return removed>0;}
 });
}
