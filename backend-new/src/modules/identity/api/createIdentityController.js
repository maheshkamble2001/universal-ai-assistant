import {createAuthController} from "./createAuthController.js";
function parsePositiveInteger(value, fallback) {
 const parsed=Number.parseInt(value,10);
 return Number.isSafeInteger(parsed)&&parsed>0?parsed:fallback;
}
export function createIdentityController({authService,userService,onSessionRevoked=null,onOtherSessionsRevoked=null}={}){
 if(!userService||typeof userService.getById!=="function"||typeof userService.list!=="function")throw new TypeError("A user service is required.");
 const auth=createAuthController({authService,userService,onSessionRevoked,onOtherSessionsRevoked});
 return Object.freeze({
  ...auth,
  async currentUser(req,res,next){try{const user=await userService.getById(req.auth.userId);if(!user)return res.status(404).json({success:false,message:"User not found."});res.status(200).json({success:true,data:user});}catch(error){next(error);}},
  async getAdminDashboard(req,res,next){
   try{
    const user=await userService.getById(req.auth.userId);
    if(!user)return res.status(404).json({success:false,message:"Administrator account was not found.",code:"ADMIN_ACCOUNT_NOT_FOUND"});
    if(user.roleId!==1||user.isMasterAdmin!==true||user.isActive!==true)return res.status(403).json({success:false,message:"An active Master Admin account is required.",code:"MASTER_ADMIN_REQUIRED"});
    return res.status(200).json({success:true,message:"Admin dashboard data retrieved successfully.",data:{adminId:user.id,roleId:user.roleId,isMasterAdmin:true,admin:{id:user.id,name:user.name,email:user.email},checkedAt:new Date().toISOString()}});
   }catch(error){return next(error);}
  },
  async listAdminUsers(req,res,next){
   try{
    const page=parsePositiveInteger(req.query.page,1),limit=Math.min(100,parsePositiveInteger(req.query.limit,10));
    const role=["admin","user"].includes(req.query.role)?req.query.role:"all";
    const status=["active","inactive"].includes(req.query.status)?req.query.status:"all";
    const search=typeof req.query.search==="string"?req.query.search.trim().slice(0,100):"";
    const result=await userService.list({limit,offset:(page-1)*limit,search,role,status});
    const totalPages=Math.ceil(result.count/limit),currentPage=totalPages===0?1:Math.min(page,totalPages);
    const rows=currentPage===page?result.rows:(await userService.list({limit,offset:(currentPage-1)*limit,search,role,status})).rows;
    return res.status(200).json({success:true,message:"Users retrieved successfully.",data:rows,pagination:{page:currentPage,limit,totalRecords:result.count,totalPages,hasNextPage:currentPage<totalPages,hasPreviousPage:currentPage>1&&totalPages>0}});
   }catch(error){return next(error);}
  },
  async updateAdminUser(req,res,next){
   try{
    if(typeof userService.updateProfile!=="function")throw new Error("User profile management is unavailable.");
    const user=await userService.updateProfile(req.params.userId,req.body||{});
    return res.status(200).json({success:true,message:"User profile updated successfully.",data:user});
   }catch(error){return next(error);}
  },
  async setAdminUserStatus(req,res,next){
   try{
    if(typeof userService.setActiveStatus!=="function")throw new Error("User status management is unavailable.");
    const user=await userService.setActiveStatus(req.params.userId,req.body?.isActive);
    return res.status(200).json({success:true,message:"User status updated successfully.",data:user});
   }catch(error){return next(error);}
  }
 });
}
