import {decryptJson} from "../infrastructure/cryptoPrimitives.js";

function parseKey(value){
 if(typeof value!=="string")throw new Error("key must be a 32-byte hex or Base64URL string.");
 let key;
 if(/^[a-fA-F0-9]{64}$/.test(value))key=Buffer.from(value,"hex");
 else if(/^[A-Za-z0-9_-]{43}$/.test(value)){
  key=Buffer.from(value,"base64url");
  if(key.toString("base64url")!==value)throw new Error("Invalid key encoding.");
 }else throw new Error("key must be a 32-byte hex or Base64URL string.");
 if(key.length!==32)throw new Error("key must decode to exactly 32 bytes.");
 return key;
}

export function createDecryptPayloadHandler(){
 return (req,res)=>{
  let key;
  try{
   key=parseKey(req.body?.key);
   const decryptedData=decryptJson(req.body?.data,key);
   res.setHeader("Cache-Control","no-store");
   return res.status(200).json({success:true,decryptedData});
  }catch{
   return res.status(400).json({success:false,message:"Invalid key or encrypted data; decryption failed."});
  }finally{
   key?.fill(0);
  }
 };
}
