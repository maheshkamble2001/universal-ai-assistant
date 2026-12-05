import {createCryptoSessionService} from "./application/cryptoSessionService.js";
import {createCryptoSessionHandler} from "./api/createCryptoSessionHandler.js";
import {createPayloadEncryptionMiddleware} from "./api/createPayloadEncryptionMiddleware.js";
import {createInMemoryCryptoSessionStore} from "./infrastructure/inMemoryCryptoSessionStore.js";

// Temporary mode: encryption works independently of Redis until Redis infrastructure is ready.
export function createTransportEncryption({enabled,masterKey,encryptionContext,logger=null}){
 if(enabled&&!masterKey)throw new TypeError("ENCRYPTION_KEY is required when ENCRYPTION_ENABLED=true.");
 const sessionStore=enabled?createInMemoryCryptoSessionStore():null;
 const service=enabled?createCryptoSessionService({sessionStore,encryptionContext}):null;
 return Object.freeze({
  sessionHandler:enabled?createCryptoSessionHandler({cryptoSessionService:service,logger}):(_req,res)=>res.status(404).json({success:false,message:"Payload encryption is disabled."}),
  middleware:createPayloadEncryptionMiddleware({enabled,cryptoSessionService:service}),
  getSessionStats:()=>service?service.getStats():Promise.resolve({activeSessions:0,maximumSessions:0,ttlLimitMs:0,checkedAt:new Date().toISOString(),storage:"disabled"}),
  close:()=>sessionStore?.close?.()||Promise.resolve()
 });
}
