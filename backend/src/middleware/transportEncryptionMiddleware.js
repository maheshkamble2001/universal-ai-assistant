import {AppError} from "../core/errors/AppError.js";
import {getCryptoSessionKey} from "../services/cryptoSessionStore.js";
import {decryptJson,encryptJson} from "../utils/crypto.js";

const SESSION_HEADER="x-crypto-session-id";
const SESSION_REQUIRED_CODE="CRYPTO_SESSION_REQUIRED";
const BOOTSTRAP_PATHS=new Set(["/api/crypto/session","/api/health"]);

function isBootstrapRequest(req){
  return BOOTSTRAP_PATHS.has(String(req.originalUrl||req.url).split("?")[0]);
}

function clearSessionKey(req){
  if(req.transportEncryptionKey){
    req.transportEncryptionKey.fill(0);
    req.transportEncryptionKey=null;
  }
}

export function createTransportEncryptionMiddleware({enabled=process.env.ENCRYPTION_ENABLED==="true"}={}){
  const active=enabled===true;
  const responseMiddleware=(req,res,next)=>{
    if(!active||isBootstrapRequest(req)) return next();
    const key=getCryptoSessionKey(req.get(SESSION_HEADER));
    if(!key) return next();
    req.transportEncryptionKey=key;
    res.setHeader("Cache-Control","no-store");
    let failed=false;
    const originalJson=res.json.bind(res);
    res.json=(body)=>{
      if(failed){res.destroy();return res;}
      try{return originalJson(encryptJson(body,key));}
      catch{
        failed=true;
        clearSessionKey(req);
        res.destroy();
        return res;
      }
    };
    res.once("finish",()=>clearSessionKey(req));
    res.once("close",()=>clearSessionKey(req));
    next();
  };
  const requestMiddleware=(req,res,next)=>{
    if(!active||isBootstrapRequest(req)) return next();
    const key=req.transportEncryptionKey;
    if(!key){
      return res.status(401).json({
        success:false,
        message:"A valid encrypted API session is required.",
        code:SESSION_REQUIRED_CODE,
      });
    }
    try{
      if(["GET","HEAD"].includes(req.method)){
        const query=req.query||{};
        if(query.reqData){
          const encrypted=typeof query.reqData==="string"?JSON.parse(query.reqData):query.reqData;
          const payload=decryptJson(encrypted,key);
          if(!payload||typeof payload!=="object"||Array.isArray(payload)) throw new Error("Encrypted query must be a JSON object.");
          Object.defineProperty(req,"query",{configurable:true,enumerable:true,writable:true,value:payload});
        }else if(Object.keys(query).length){
          throw new Error("Encrypted query data is required.");
        }
      }else{
        req.body=decryptJson(req.body,key);
      }
      next();
    }catch(error){
      next(new AppError("Request payload is invalid or could not be decrypted.",400,"REQUEST_DECRYPTION_FAILED"));
    }
  };
  return Object.freeze({responseMiddleware,requestMiddleware,enabled:active});
}
