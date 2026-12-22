import {AppError} from "../../../core/errors/AppError.js";
import {asyncHandler} from "../../../core/http/asyncHandler.js";

export function createCryptoSessionHandler({cryptoSessionService,logger=null}){
  return asyncHandler(async(req,res)=>{
    try {
      const data=await cryptoSessionService.createSession(req.body?.clientPublicKey,req.auth?.userId??null);
      return res.status(201).json({success:true,data});
    } catch(error) {
      if(error?.code==="CRYPTO_SESSION_LIMIT") {
        throw new AppError("The maximum number of active encrypted sessions has been reached.",{code:"CRYPTO_SESSION_LIMIT",statusCode:429,cause:error});
      }

      // Keep the client response generic; record the underlying cause only on the server.
      logger?.error?.("crypto.session.create_failed",{
        requestId:req.requestId||null,
        code:error?.code||"CRYPTO_SESSION_CREATION_FAILED",
        name:error?.name||"Error",
        message:error?.message||"Unknown error",
        causeCode:error?.cause?.code||null,
        causeMessage:error?.cause?.message||null,
        stack:error?.stack||null,
      });

      throw new AppError("Unable to create encrypted session.",{code:"CRYPTO_SESSION_CREATION_FAILED",statusCode:400,cause:error});
    }
  });
}
