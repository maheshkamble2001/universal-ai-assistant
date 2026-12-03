import {randomUUID} from "node:crypto";
import {CRYPTO_SESSION_TTL_MS} from "../domain/encryptionPolicy.js";
export function createRedisCryptoSessionStore({redis,prefix="crypto:session:"}={}) {
  if(!redis) throw new TypeError("A connected Redis client is required.");
  return Object.freeze({
    async create(key,ttl=CRYPTO_SESSION_TTL_MS){
      if(!Buffer.isBuffer(key)||key.length!==32) throw new Error("Session key must be 32 bytes.");
      if(!Number.isFinite(ttl)||ttl<=0||ttl>CRYPTO_SESSION_TTL_MS) throw new Error("Crypto session TTL exceeds five minutes.");
      const id=randomUUID();
      await redis.set(prefix+id,JSON.stringify({key:key.toString("base64url")}),"PX",ttl);
      return {sessionId:id,expiresAt:Date.now()+ttl};
    },
    async getKey(id){
      if(typeof id!=="string"||!id) return null;
      const raw=await redis.get(prefix+id);
      if(!raw) return null;
      try {const key=Buffer.from(JSON.parse(raw).key,"base64url");return key.length===32?key:null;} catch{return null;}
    },
    async delete(id){return (await redis.del(prefix+id))>0;}
  });
}
