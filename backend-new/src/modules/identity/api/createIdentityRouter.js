import {Router} from "express";
import {rateLimit} from "express-rate-limit";
import {createAuthController} from "./createAuthController.js";
export function createIdentityRouter({authService,authenticate}={}){
 if(typeof authenticate!=="function")throw new TypeError("An authentication middleware is required.");
 const router=Router(),controller=createAuthController({authService});
 const loginLimiter=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:"draft-8",legacyHeaders:false,message:{success:false,message:"Too many login attempts. Please try again later."}});
 router.post("/login",loginLimiter,controller.login);
 router.post("/logout",authenticate,controller.logout);
 return router;
}
