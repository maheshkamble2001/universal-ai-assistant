import {CRYPTO_SESSION_TTL_MS} from "../domain/encryptionPolicy.js";
import {createEcdhSessionMaterial} from "../infrastructure/cryptoPrimitives.js";
export function createCryptoSessionService({sessionStore}){
  return Object.freeze({
    async createSession(clientPublicKey){
      const material=createEcdhSessionMaterial(clientPublicKey);
      try {
        const session=await sessionStore.create(material.sessionKey,CRYPTO_SESSION_TTL_MS);
        return {...session,serverPublicKey:material.serverPublicKey,salt:material.salt,algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM"};
      } finally {material.sessionKey.fill(0);}
    },
    getSessionKey:id=>sessionStore.getKey(id),
    getStats:()=>sessionStore.getStats()
  });
}
