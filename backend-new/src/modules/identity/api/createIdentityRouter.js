import {Router} from "express";
import {createAuthController} from "./createAuthController.js";
export function createIdentityRouter({authService,authenticate}={}){
 if(typeof authenticate!=="function")throw new TypeError("An authentication middleware is required.");
 const router=Router(),controller=createAuthController({authService});
 router.post("/login",controller.login);
 router.post("/logout",authenticate,controller.logout);
 return router;
}
