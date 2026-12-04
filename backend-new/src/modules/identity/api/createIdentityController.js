import {createAuthController} from "./createAuthController.js";
import {requireMasterAdmin} from "../../authorization/domain/rolePolicy.js";
function parsePositiveInteger(value, fallback) {
 const parsed=Number.parseInt(value,10);
 return Number.isSafeInteger(parsed)&&parsed>0?parsed:fallback;
}
export function createIdentityController({authService,userService}={}){
 if(!userService||typeof userService.getById!=="function"||typeof userService.list!=="function")throw new TypeError("A user service is required.");
 const auth=createAuthController({authService});
 return Object.freeze({
  ...auth,
  async currentUser(req,res,next){try{const user=await userService.getById(req.auth.userId);if(!user)return res.status(404).json({success:false,message:"User not found."});res.status(200).json({success:true,data:user});}catch(error){next(error);}},
  async listUsers(req,res,next){try{if(!requireMasterAdmin(req.auth))return res.status(403).json({success:false,message:"Master Admin privileges are required."});const result=await userService.list(req.auth,{limit:req.query.limit,offset:req.query.offset,search:req.query.search});res.status(200).json({success:true,data:result});}catch(error){next(error);}},
  async listAdminUsers(req,res,next){
   try{
    const page=parsePositiveInteger(req.query.page,1),limit=Math.min(100,parsePositiveInteger(req.query.limit,10));
    const role=["admin","user"].includes(req.query.role)?req.query.role:"all";
    const status=["active","inactive"].includes(req.query.status)?req.query.status:"all";
    const result=await userService.list(req.auth,{limit,offset:(page-1)*limit,search:typeof req.query.search==="string"?req.query.search.trim().slice(0,100):"",role,status});
    const totalPages=Math.ceil(result.count/limit),currentPage=totalPages===0?1:Math.min(page,totalPages);
    if(currentPage!==page){
     const adjusted=await userService.list(req.auth,{limit,offset:(currentPage-1)*limit,search:typeof req.query.search==="string"?req.query.search.trim().slice(0,100):"",role,status});
     result.rows=adjusted.rows;
    }
    return res.status(200).json({success:true,message:"Users retrieved successfully.",data:result.rows,pagination:{page:currentPage,limit,totalRecords:result.count,totalPages,hasNextPage:currentPage<totalPages,hasPreviousPage:currentPage>1&&totalPages>0}});
   }catch(error){return next(error);}
  }
 });
}
