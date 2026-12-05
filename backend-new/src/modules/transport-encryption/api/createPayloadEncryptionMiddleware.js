import {AppError} from "../../../core/errors/AppError.js";
import {asyncHandler} from "../../../core/http/asyncHandler.js";
import {CRYPTO_SESSION_HEADER} from "../../../shared/contracts/encryptedPayload.js";
import {decryptJson,encryptJson} from "../infrastructure/cryptoPrimitives.js";

export function createPayloadEncryptionMiddleware({enabled,cryptoSessionService}){
  if(!enabled) return (_req,_res,next)=>next();
  return asyncHandler(async(req,res,next)=>{
    const key=await cryptoSessionService.getSessionKey(req.get(CRYPTO_SESSION_HEADER));
    if(!key) throw new AppError("A valid encrypted session is required.",{code:"CRYPTO_SESSION_REQUIRED",statusCode:401});

    res.setHeader("Cache-Control","no-store");
    let cleared=false;
    let encryptionFailed=false;
    const clear=()=>{if(!cleared){cleared=true;key.fill(0);}};
    res.once("finish",clear);
    res.once("close",clear);

    const originalJson=res.json.bind(res);
    res.json=(body)=>{
      // Never fall back to a plaintext response if response encryption fails.
      if(encryptionFailed){
        res.destroy();
        return res;
      }
      try{
        return originalJson(encryptJson(body,key));
      }catch{
        encryptionFailed=true;
        clear();
        res.destroy();
        return res;
      }
    };

    try{
      if(["GET","HEAD"].includes(req.method)){
        if(req.query?.reqData){
          const encoded=req.query.reqData;
          const encrypted=typeof encoded==="string"?JSON.parse(encoded):encoded;
          const payload=decryptJson(encrypted,key);
          if(!payload||typeof payload!=="object"||Array.isArray(payload)){
            throw new Error("Encrypted query payload must be a JSON object.");
          }
          Object.defineProperty(req,"query",{configurable:true,enumerable:true,writable:true,value:payload});
        }else if(Object.keys(req.query||{}).length){
          throw new Error("Encrypted reqData query parameter is required.");
        }
      }else{
        req.body=decryptJson(req.body,key);
      }
    }catch(error){
      throw new AppError("Request payload is invalid or could not be decrypted.",{code:"REQUEST_DECRYPTION_FAILED",statusCode:400,cause:error});
    }
    return next();
  });
}
