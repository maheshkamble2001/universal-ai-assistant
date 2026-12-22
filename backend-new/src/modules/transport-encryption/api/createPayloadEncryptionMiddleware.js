import {AppError} from "../../../core/errors/AppError.js";
import {asyncHandler} from "../../../core/http/asyncHandler.js";
import {CRYPTO_SESSION_HEADER} from "../../../shared/contracts/encryptedPayload.js";
import {decryptJson,encryptJson} from "../infrastructure/cryptoPrimitives.js";

async function authenticateRequest(req,res,authenticate){
 if(typeof authenticate!=="function")throw new AppError("Authentication is required for this encrypted session.",{code:"AUTHENTICATION_REQUIRED",statusCode:401});
 await new Promise((resolve,reject)=>{
  let settled=false;
  const finish=(error)=>{if(settled)return;settled=true;error?reject(error):resolve();};
  try{
   Promise.resolve(authenticate(req,res,finish)).then(()=>{if(res.headersSent)finish();},finish);
  }catch(error){finish(error);}
 });
 return !res.headersSent;
}

export function createPayloadEncryptionMiddleware({enabled,cryptoSessionService,authenticate=null}){
  if(!enabled) return (_req,_res,next)=>next();
  return asyncHandler(async(req,res,next)=>{
    const session=await cryptoSessionService.getSession(req.get(CRYPTO_SESSION_HEADER));
    if(!session||!Buffer.isBuffer(session.key)||session.key.length!==32) throw new AppError("A valid encrypted session is required.",{code:"CRYPTO_SESSION_REQUIRED",statusCode:401});
    const key=session.key;
    if(session.userId===null){
      if(req.method!=="POST"||req.path!=="/auth/login"){
        key.fill(0);
        throw new AppError("An authenticated encrypted session is required.",{code:"CRYPTO_SESSION_USER_BINDING_REQUIRED",statusCode:401});
      }
    }else{
      let authenticated=false;
      try{authenticated=await authenticateRequest(req,res,authenticate);}catch(error){key.fill(0);throw error;}
      if(!authenticated){key.fill(0);return;}
      if(String(req.auth?.userId)!==String(session.userId)){
        key.fill(0);
        throw new AppError("Encrypted session does not belong to the authenticated user.",{code:"CRYPTO_SESSION_USER_MISMATCH",statusCode:403});
      }
    }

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
