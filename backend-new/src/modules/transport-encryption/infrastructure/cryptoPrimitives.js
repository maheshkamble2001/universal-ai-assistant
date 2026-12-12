import {createCipheriv,createDecipheriv,createPublicKey,diffieHellman,generateKeyPairSync,hkdfSync,randomBytes} from "node:crypto";
import {ENCRYPTED_PAYLOAD_VERSION} from "../../../shared/contracts/encryptedPayload.js";
import {HKDF_INFO,MAX_ENCRYPTED_JSON_BYTES} from "../domain/encryptionPolicy.js";
const ALG="aes-256-gcm";
function keyCheck(k){if(!Buffer.isBuffer(k)||k.length!==32)throw Error("Encryption key must be a 32-byte Buffer.");}
function decode(v){if(typeof v!=="string"||!/^[A-Za-z0-9_-]*$/.test(v))throw Error("Invalid encrypted payload encoding.");const b=Buffer.from(v,"base64url");if(b.toString("base64url")!==v)throw Error("Invalid encrypted payload encoding.");return b;}
export function encryptJson(data,key){keyCheck(key);const s=JSON.stringify(data);if(s===undefined)throw Error("Payload must be JSON serializable.");const p=Buffer.from(s);if(p.length>MAX_ENCRYPTED_JSON_BYTES)throw Error("Payload exceeds 56 MB.");const iv=randomBytes(12),c=createCipheriv(ALG,key,iv),ciphertext=Buffer.concat([c.update(p),c.final()]);return {version:ENCRYPTED_PAYLOAD_VERSION,iv:iv.toString("base64url"),ciphertext:ciphertext.toString("base64url"),tag:c.getAuthTag().toString("base64url")};}
export function decryptJson(v,key){keyCheck(key);if(!v||v.version!==1||typeof v.iv!=="string"||typeof v.ciphertext!=="string"||typeof v.tag!=="string")throw Error("Invalid encrypted payload.");const iv=decode(v.iv),ct=decode(v.ciphertext),tag=decode(v.tag);if(iv.length!==12||tag.length!==16||ct.length>MAX_ENCRYPTED_JSON_BYTES)throw Error("Invalid encrypted payload size.");const d=createDecipheriv(ALG,key,iv);d.setAuthTag(tag);const p=Buffer.concat([d.update(ct),d.final()]);if(p.length>MAX_ENCRYPTED_JSON_BYTES)throw Error("Decrypted payload exceeds 56 MB.");return JSON.parse(p.toString("utf8"));}
export function createEcdhSessionMaterial(clientPublicKey,{info=HKDF_INFO}={}){
 if(typeof clientPublicKey!=="string"||!/^[A-Za-z0-9_-]+$/.test(clientPublicKey)||clientPublicKey.length>512){
  throw new Error("clientPublicKey must be a Base64URL-encoded P-256 SPKI public key.");
 }
 if(!Buffer.isBuffer(info)||info.length<1||info.length>256)throw new Error("Encryption context must be a Buffer between 1 and 256 bytes.");

 // Web Crypto exportKey("spki", publicKey) produces this 91-byte P-256 DER structure.
 // Validate it before OpenSSL parsing so malformed client input gets an actionable error.
 const der=Buffer.from(clientPublicKey,"base64url");
 const p256SpkiPrefix=Buffer.from("3059301306072a8648ce3d020106082a8648ce3d03010703420004","hex");
 if(der.toString("base64url")!==clientPublicKey||der.length!==91||!der.subarray(0,p256SpkiPrefix.length).equals(p256SpkiPrefix)){
  throw new Error("clientPublicKey is not a valid P-256 SPKI DER key. Generate it with crypto.subtle.exportKey('spki', publicKey) and encode it as Base64URL.");
 }

 let secret,derived;
 try{
  const client=createPublicKey({key:der,format:"der",type:"spki"});
  if(client.asymmetricKeyType!=="ec"||client.asymmetricKeyDetails?.namedCurve!=="prime256v1"){
   throw new Error("Client key must use ECDH P-256.");
  }
  const {publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  secret=diffieHellman({privateKey,publicKey:client});
  const salt=randomBytes(32);
  derived=Buffer.from(hkdfSync("sha256",secret,salt,info,32));
  return {sessionKey:Buffer.from(derived),serverPublicKey:publicKey.export({format:"der",type:"spki"}).toString("base64url"),salt:salt.toString("base64url")};
 }finally{secret?.fill(0);derived?.fill(0);}
}
