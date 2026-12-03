import {AppError} from "../../../core/errors/AppError.js";
import {asyncHandler} from "../../../core/http/asyncHandler.js";
export function createCryptoSessionHandler({cryptoSessionService}){
  return asyncHandler(async(req,res)=>{
    try {const data=await cryptoSessionService.createSession(req.body?.clientPublicKey);return res.status(201).json({success:true,data});}
    catch(error){throw new AppError("Unable to create encrypted session.",{code:"CRYPTO_SESSION_CREATION_FAILED",statusCode:400,cause:error});}
  });
}
