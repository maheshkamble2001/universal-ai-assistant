export function createRedisSessionStore({redis,keyPrefix="auth:session:"}={}){
 if(!redis||typeof redis.set!=="function"||typeof redis.get!=="function"||typeof redis.del!=="function")throw new TypeError("A connected Redis client is required.");
 return Object.freeze({
  async save(id,value,ttlSeconds){await redis.set(`${keyPrefix}${id}`,JSON.stringify(value),"EX",ttlSeconds);},
  async get(id){const value=await redis.get(`${keyPrefix}${id}`);if(!value)return null;try{return JSON.parse(value);}catch{await redis.del(`${keyPrefix}${id}`);return null;}},
  async remove(id){await redis.del(`${keyPrefix}${id}`);},
  async getStats(){
   let cursor="0",count=0;
   do {
    const [next,keys]=await redis.scan(cursor,"MATCH",`${keyPrefix}*`,"COUNT",200);
    cursor=next;count+=keys.length;
   } while(cursor!=="0");
   return {activeRedisSessions:count,checkedAt:new Date().toISOString()};
  },
  async getStats(){
   let cursor="0",count=0;
   do {
    const [next,keys]=await redis.scan(cursor,"MATCH",`${keyPrefix}*`,"COUNT",200);
    cursor=next;count+=keys.length;
   } while(cursor!=="0");
   return {activeRedisSessions:count,checkedAt:new Date().toISOString()};
  }
 });
}
