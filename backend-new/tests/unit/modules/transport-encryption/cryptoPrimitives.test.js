import test from "node:test";
import assert from "node:assert/strict";
import {createPublicKey,diffieHellman,generateKeyPairSync,hkdfSync} from "node:crypto";
import {createEcdhSessionMaterial,decryptJson,encryptJson} from "../../../../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";
import {HKDF_INFO,MAX_ENCRYPTED_JSON_BYTES} from "../../../../src/modules/transport-encryption/domain/encryptionPolicy.js";

test("encryptJson and decryptJson round-trip nested JSON values",()=>{
  const key=Buffer.alloc(32,7),value={user:{id:42},items:["a",2,true],nullable:null};
  const encrypted=encryptJson(value,key);
  assert.equal(encrypted.version,1);
  assert.deepEqual(decryptJson(encrypted,key),value);
});

test("encryptJson uses a fresh IV for each payload",()=>{
  const key=Buffer.alloc(32,3),first=encryptJson({ok:true},key),second=encryptJson({ok:true},key);
  assert.notEqual(first.iv,second.iv);
});

test("decryptJson rejects a modified authentication tag",()=>{
  const key=Buffer.alloc(32,9),encrypted=encryptJson({secret:"value"},key);
  const tag=Buffer.from(encrypted.tag,"base64url");tag[0]^=1;encrypted.tag=tag.toString("base64url");
  assert.throws(()=>decryptJson(encrypted,key));
});

test("decryptJson rejects malformed versions and encodings",()=>{
  const key=Buffer.alloc(32,1);
  assert.throws(()=>decryptJson({version:2,iv:"",ciphertext:"",tag:""},key),/Invalid encrypted payload/);
  assert.throws(()=>decryptJson({version:1,iv:"*",ciphertext:"",tag:""},key),/Invalid encrypted payload encoding/);
});

test("encryption requires a 32-byte key and JSON serializable input",()=>{
  assert.throws(()=>encryptJson({ok:true},Buffer.alloc(16)),/32-byte/);
  assert.throws(()=>decryptJson({version:1,iv:"",ciphertext:"",tag:""},Buffer.alloc(16)),/32-byte/);
  assert.throws(()=>encryptJson(undefined,Buffer.alloc(32)),/JSON serializable/);
});

test("encryptJson rejects payloads larger than the 56 MB limit", () => {
  assert.throws(
    () => encryptJson(
      { value: "x".repeat(MAX_ENCRYPTED_JSON_BYTES) },
      Buffer.alloc(32)
    ),
    /exceeds 56 MB/
  );
});

test("ECDH session material derives the same shared key for the client",()=>{
  const {publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const clientPublicKey=publicKey.export({format:"der",type:"spki"}).toString("base64url");
  const material=createEcdhSessionMaterial(clientPublicKey);
  const serverPublic=createPublicKey({key:Buffer.from(material.serverPublicKey,"base64url"),format:"der",type:"spki"});
  const secret=diffieHellman({privateKey,publicKey:serverPublic});
  const expected=Buffer.from(hkdfSync("sha256",secret,Buffer.from(material.salt,"base64url"),HKDF_INFO,32));
  assert.deepEqual(material.sessionKey,expected);
  secret.fill(0);expected.fill(0);material.sessionKey.fill(0);
});

test("ECDH session material rejects malformed and non-P-256 public keys",()=>{
  assert.throws(()=>createEcdhSessionMaterial("not-a-key"));
  const {publicKey}=generateKeyPairSync("ec",{namedCurve:"secp384r1"});
  const encoded=publicKey.export({format:"der",type:"spki"}).toString("base64url");
  assert.throws(()=>createEcdhSessionMaterial(encoded),/P-256/);
});

test("decryptJson rejects an incorrect 32-byte key",()=>{
  const encrypted=encryptJson({secret:"value"},Buffer.alloc(32,4));
  assert.throws(()=>decryptJson(encrypted,Buffer.alloc(32,5)));
});

test("decryptJson rejects modified ciphertext",()=>{
  const key=Buffer.alloc(32,6),encrypted=encryptJson({secret:"value"},key);
  const ciphertext=Buffer.from(encrypted.ciphertext,"base64url");
  ciphertext[0]^=1;
  encrypted.ciphertext=ciphertext.toString("base64url");
  assert.throws(()=>decryptJson(encrypted,key));
});
