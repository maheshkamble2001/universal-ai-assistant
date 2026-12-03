import {CRYPTO_SESSION_TTL_MS} from "../domain/encryptionPolicy.js";
import {createEcdhSessionMaterial} from "../infrastructure/cryptoPrimitives.js";
export function createCryptoSessionService({sessionStore}){return Object.freeze({createSession(clientPublicKey){const m=createEcdhSessionMaterial(clientPublicKey);try{const s=sessionStore.create(m.sessionKey,CRYPTO_SESSION_TTL_MS);return {...s,serverPublicKey:m.serverPublicKey,salt:m.salt,algorithm:"ECDH-P256/HKDF-SHA256/AES-256-GCM"};}finally{m.sessionKey.fill(0);}},getSessionKey:id=>sessionStore.getKey(id)}); }
