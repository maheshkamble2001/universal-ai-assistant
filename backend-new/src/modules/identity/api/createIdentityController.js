import {createAuthController} from "./createAuthController.js";
import {requireMasterAdmin} from "../../authorization/domain/rolePolicy.js";
export function createIdentityController({authService,userService}={}){
 if(!userService||typeof userService.getById!=="function"||typeof userService.list!=="function")throw new TypeError("A user service is required.");
 const auth=createAuthController({authService});
 return Object.freeze({
  ...auth,
  async currentUser(req,res,next){try{const user=await userService.getById(req.auth.userId);if(!user)return res.status(404).json({success:false,message:"User not found."});res.status(200).json({success:true,data:user});}catch(error){next(error);}},
  async listUsers(req,res,next){try{if(!requireMasterAdmin(req.auth))return res.status(403).json({success:false,message:"Master Admin privileges are required."});const result=await userService.list(req.auth,{limit:req.query.limit,offset:req.query.offset,search:req.query.search});res.status(200).json({success:true,data:result});}catch(error){next(error);}}
 });
}
