import {createCryptoSessionService} from "./application/cryptoSessionService.js";
import {createCryptoSessionHandler} from "./api/createCryptoSessionHandler.js";
import {createPayloadEncryptionMiddleware} from "./api/createPayloadEncryptionMiddleware.js";
import {createInMemoryCryptoSessionStore} from "./infrastructure/inMemoryCryptoSessionStore.js";
export function createTransportEncryption({enabled}){const sessionStore=createInMemoryCryptoSessionStore(),cryptoSessionService=createCryptoSessionService({sessionStore});return {sessionHandler:createCryptoSessionHandler({cryptoSessionService}),middleware:createPayloadEncryptionMiddleware({enabled,cryptoSessionService})};}
