import Redis from "ioredis";
export function createRedisClient({url,keyPrefix="uaa:",logger=console}={}) {
  if (!url) throw new Error("REDIS_URL is required.");
  const client = new Redis(url,{lazyConnect:true,keyPrefix,maxRetriesPerRequest:2,enableReadyCheck:true,connectTimeout:10000,retryStrategy:n=>Math.min(n*250,3000)});
  client.on("error",e=>logger.warn?.("redis.error",{message:e.message}));
  client.on("ready",()=>logger.info?.("redis.ready"));
  return Object.freeze({
    client,
    async connect(){if(client.status==="wait") await client.connect(); await client.ping(); return client;},
    async close(){if(client.status!=="end") await client.quit();}
  });
}
