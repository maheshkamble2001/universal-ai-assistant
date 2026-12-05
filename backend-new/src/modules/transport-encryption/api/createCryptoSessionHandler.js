import {AppError} from "../../../core/errors/AppError.js";
import {asyncHandler} from "../../../core/http/asyncHandler.js";
export function createCryptoSessionHandler({cryptoSessionService}){
  return asyncHandler(async(req,res)=>{
    try {
      const data=await cryptoSessionService.createSession(req.body?.clientPublicKey);
      return res.status(201).json({success:true,data});
    } catch(error) {
      if(error?.code==="CRYPTO_SESSION_LIMIT") {
        throw new AppError("The maximum number of active encrypted sessions has been reached.",{code:"CRYPTO_SESSION_LIMIT",statusCode:429,cause:error});
      }
      throw new AppError("Unable to create encrypted session.",{code:"CRYPTO_SESSION_CREATION_FAILED",statusCode:400,cause:error});
    }
  });
}
