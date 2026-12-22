import {CRYPTO_SESSION_TTL_MS} from "../domain/encryptionPolicy.js";
import {createEcdhSessionMaterial} from "../infrastructure/cryptoPrimitives.js";
function sessionStoreUnavailable(cause){const error=new Error("Encrypted session storage is temporarily unavailable.",{cause});error.code="ENCRYPTION_SESSION_STORE_UNAVAILABLE";return error;}
export function createCryptoSessionService({sessionStore,encryptionContext}){
 const info=Buffer.from(String(encryptionContext||"universal-ai-assistant:transport:v1"),"utf8");
 if(info.length<1||info.length>256)throw new TypeError("Encryption context must be between 1 and 256 UTF-8 bytes.");
 return Object.freeze({
  async createSession(clientPublicKey,userId=null){
   const material=createEcdhSessionMaterial(clientPublicKey,{info});
   try{let session;try{session=await sessionStore.create(material.sessionKey,CRYPTO_SESSION_TTL_MS,userId);}catch(error){if(error?.code==="CRYPTO_SESSION_LIMIT")throw error;throw sessionStoreUnavailable(error);}return {...session,serverPublicKey:material.serverPublicKey,salt:material.salt,algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM"};}finally{material.sessionKey.fill(0);}
  },
  async getSession(id){try{return await sessionStore.getSession(id);}catch(error){throw sessionStoreUnavailable(error);}},
  getStats:()=>sessionStore.getStats()
 });
}
