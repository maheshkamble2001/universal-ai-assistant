export function createAuthController({authService}={}){
 if(!authService||typeof authService.login!=="function"||typeof authService.logout!=="function")throw new TypeError("An authentication service is required.");
 return Object.freeze({
  async login(req,res,next){try{const result=await authService.login(req.body||{});res.status(200).json({success:true,data:result});}catch(error){next(error);}},
  async logout(req,res,next){try{const sessionId=req.auth?.sessionId;if(!sessionId)return res.status(401).json({success:false,message:"Authentication is required."});await authService.logout(sessionId);res.status(200).json({success:true,message:"Logged out successfully."});}catch(error){next(error);}}
 });
}
