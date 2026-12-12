export function createAuthController({authService,onSessionRevoked=null,onOtherSessionsRevoked=null}={}){
 if(!authService||typeof authService.login!=="function"||typeof authService.logout!=="function")throw new TypeError("An authentication service is required.");
 return Object.freeze({
  async login(req,res,next){
   try{
    const result=await authService.login(req.body||{},{requireMasterAdmin:true});
    return res.status(200).json({success:true,message:"Master Admin login successful.",data:result});
   }catch(error){return next(error);}
  },
  async logout(req,res,next){
   try{
    const sessionId=req.auth?.sessionId;
    if(!sessionId)return res.status(401).json({success:false,message:"Authentication is required.",code:"AUTHENTICATION_REQUIRED"});
    await authService.logout(sessionId);
    onSessionRevoked?.(sessionId);
    return res.status(200).json({success:true,message:"Logout successful.",data:{loggedOut:true}});
   }catch(error){return next(error);}
  },
  async listSessions(req,res,next){
   try{
    const sessions=await authService.listSessions(req.auth.userId,req.auth.sessionId);
    return res.status(200).json({success:true,message:"Active sessions retrieved successfully.",data:sessions});
   }catch(error){return next(error);}
  },
  async revokeOtherSessions(req,res,next){
   try{
    const result=await authService.revokeOtherSessions(req.auth.userId,req.auth.sessionId);
    onOtherSessionsRevoked?.(req.auth.userId,req.auth.sessionId);
    return res.status(200).json({success:true,message:"All other active sessions have been revoked.",data:result});
   }catch(error){return next(error);}
  }
 });
}
