import {createCryptoSessionService} from "./application/cryptoSessionService.js";
import {createCryptoSessionHandler} from "./api/createCryptoSessionHandler.js";
import {createPayloadEncryptionMiddleware} from "./api/createPayloadEncryptionMiddleware.js";
import {createRedisCryptoSessionStore} from "./infrastructure/redisCryptoSessionStore.js";
export function createTransportEncryption({enabled,redis}){
  if(enabled&&!redis) throw new TypeError("Redis must be connected when ENCRYPTION_ENABLED=true.");
  const service=enabled?createCryptoSessionService({sessionStore:createRedisCryptoSessionStore({redis})}):null;
  return Object.freeze({
    sessionHandler:enabled?createCryptoSessionHandler({cryptoSessionService:service}):(_req,res)=>res.status(404).json({success:false,message:"Payload encryption is disabled."}),
    middleware:createPayloadEncryptionMiddleware({enabled,cryptoSessionService:service}),
    getSessionStats:()=>service?service.getStats():Promise.resolve({activeSessions:0,maximumSessions:0,ttlLimitMs:0,checkedAt:new Date().toISOString()})
  });
}
