import {createHash} from "node:crypto";

const DEFAULT_LIMIT=10;
const DEFAULT_WINDOW_SECONDS=15*60;

export function createRedisLoginAttemptStore({
 redis,
 keyPrefix="auth:login:attempts:",
 limit=DEFAULT_LIMIT,
 windowSeconds=DEFAULT_WINDOW_SECONDS
}={}){
 if(!redis||typeof redis.get!=="function"||typeof redis.incr!=="function"||typeof redis.expire!=="function"||typeof redis.ttl!=="function"||typeof redis.del!=="function"){
  throw new TypeError("A connected Redis client is required for login attempt protection.");
 }
 if(!Number.isInteger(limit)||limit<1)throw new TypeError("Login attempt limit must be a positive integer.");
 if(!Number.isInteger(windowSeconds)||windowSeconds<1)throw new TypeError("Login attempt window must be a positive integer.");

 const keyFor=email=>keyPrefix+createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex");

 return Object.freeze({
  async getStatus(email){
   const key=keyFor(email);
   const [rawCount,ttl]=await Promise.all([redis.get(key),redis.ttl(key)]);
   const count=Number(rawCount)||0;
   if(ttl<=0){
    if(count>0)await redis.del(key);
    return {locked:false,attempts:0,retryAfterSeconds:0};
   }
   return {
    locked:count>=limit,
    attempts:count,
    retryAfterSeconds:count>=limit?ttl:0
   };
  },
  async recordFailure(email){
   const key=keyFor(email);
   const count=await redis.incr(key);
   if(count===1)await redis.expire(key,windowSeconds);
   const ttl=await redis.ttl(key);
   return {
    locked:count>=limit,
    attempts:count,
    retryAfterSeconds:count>=limit?Math.max(1,ttl):0
   };
  },
  async clear(email){
   await redis.del(keyFor(email));
  }
 });
}
