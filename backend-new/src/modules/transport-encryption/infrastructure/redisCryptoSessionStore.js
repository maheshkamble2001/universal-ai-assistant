import {randomUUID} from "node:crypto";
import {CRYPTO_SESSION_TTL_MS,MAX_CRYPTO_SESSIONS} from "../domain/encryptionPolicy.js";

const CREATE_SESSION_SCRIPT=`
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", ARGV[1])
if redis.call("ZCARD", KEYS[1]) >= tonumber(ARGV[2]) then
  return 0
end
redis.call("SET", KEYS[2], ARGV[5], "PX", ARGV[3])
redis.call("ZADD", KEYS[1], tonumber(ARGV[1]) + tonumber(ARGV[3]), ARGV[4])
redis.call("PEXPIRE", KEYS[1], ARGV[3])
return 1
`;

export function createRedisCryptoSessionStore({redis,prefix="crypto:session:",maxSessions=MAX_CRYPTO_SESSIONS}={}) {
  if(!redis) throw new TypeError("A connected Redis client is required.");
  if(!Number.isInteger(maxSessions)||maxSessions<1||maxSessions>MAX_CRYPTO_SESSIONS) throw new TypeError("maxSessions must be between 1 and MAX_CRYPTO_SESSIONS.");
  const indexKey=prefix+"index";
  return Object.freeze({
    async create(key,ttl=CRYPTO_SESSION_TTL_MS){
      if(!Buffer.isBuffer(key)||key.length!==32) throw new Error("Session key must be 32 bytes.");
      if(!Number.isFinite(ttl)||ttl<=0||ttl>CRYPTO_SESSION_TTL_MS) throw new Error("Crypto session TTL exceeds five minutes.");
      const id=randomUUID(),sessionKey=prefix+id;
      const stored=JSON.stringify({key:key.toString("base64url")});
      const created=await redis.eval(CREATE_SESSION_SCRIPT,2,indexKey,sessionKey,Date.now(),maxSessions,ttl,id,stored);
      if(Number(created)!==1){
        const error=new Error("The maximum number of active encrypted sessions has been reached.");
        error.code="CRYPTO_SESSION_LIMIT";
        throw error;
      }
      return {sessionId:id,expiresAt:Date.now()+ttl};
    },
    async getKey(id){
      if(typeof id!=="string"||!id) return null;
      const raw=await redis.get(prefix+id);
      if(!raw) return null;
      try {
        const encoded=JSON.parse(raw).key;
        if(typeof encoded!=="string") return null;
        const key=Buffer.from(encoded,"base64url");
        return key.length===32&&key.toString("base64url")===encoded?key:null;
      } catch{return null;}
    },
    async getStats(){
      const now=Date.now();
      await redis.zremrangebyscore(indexKey,"-inf",now);
      return {
        activeSessions:await redis.zcard(indexKey),
        maximumSessions:maxSessions,
        ttlLimitMs:CRYPTO_SESSION_TTL_MS,
        checkedAt:new Date().toISOString()
      };
    },
    async delete(id){
      if(typeof id!=="string"||!id) return false;
      const removed=await redis.del(prefix+id);
      await redis.zrem(indexKey,id);
      return removed>0;
    }
  });
}
