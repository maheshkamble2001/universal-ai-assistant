import test from "node:test";
import assert from "node:assert/strict";
import {createDecryptPayloadHandler} from "../../../../src/modules/transport-encryption/api/createDecryptPayloadHandler.js";
import {encryptJson} from "../../../../src/modules/transport-encryption/infrastructure/cryptoPrimitives.js";

function response(){
 return {statusCode:200,headers:{},body:null,setHeader(name,value){this.headers[name]=value;return this;},status(code){this.statusCode=code;return this;},json(value){this.body=value;return this;}};
}

test("decrypt endpoint handler accepts a hex key and returns decrypted JSON",()=>{
 const key=Buffer.alloc(32,11),res=response(),data=encryptJson({message:"hello"},key);
 createDecryptPayloadHandler()({body:{key:key.toString("hex"),data}},res);
 assert.equal(res.statusCode,200);
 assert.deepEqual(res.body,{success:true,decryptedData:{message:"hello"}});
 assert.equal(res.headers["Cache-Control"],"no-store");
});

test("decrypt endpoint handler accepts a canonical Base64URL key",()=>{
 const key=Buffer.alloc(32,12),res=response(),data=encryptJson({ok:true},key);
 createDecryptPayloadHandler()({body:{key:key.toString("base64url"),data}},res);
 assert.equal(res.statusCode,200);
 assert.deepEqual(res.body.decryptedData,{ok:true});
});

test("decrypt endpoint handler rejects invalid key or payload without exposing details",()=>{
 const res=response();
 createDecryptPayloadHandler()({body:{key:"wrong",data:{}}},res);
 assert.equal(res.statusCode,400);
 assert.deepEqual(res.body,{success:false,message:"Invalid key or encrypted data; decryption failed."});
});
