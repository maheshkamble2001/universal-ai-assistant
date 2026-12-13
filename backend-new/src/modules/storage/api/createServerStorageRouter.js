import {Router} from "express";
import {createReadStream} from "node:fs";
import {createServerStorageService} from "../infrastructure/createServerStorageService.js";

export function createServerStorageRouter({authenticate,rootPath,logger}={}){
 if(typeof authenticate!=="function")throw new TypeError("Storage authentication middleware is required.");
 const service=createServerStorageService({rootPath}),router=Router();
 router.use(authenticate);
 router.get("/browse",async(req,res,next)=>{try{const result=await service.list({page:req.query.page,limit:req.query.limit,category:req.query.category||"all"});return res.json({success:true,...result});}catch(error){return next(error);}});
 router.get("/search",async(req,res,next)=>{try{const result=await service.list({query:req.query.q||"",page:req.query.page,limit:req.query.limit,category:req.query.category||"all"});return res.json({success:true,...result});}catch(error){return next(error);}});
 router.get("/files/:fileId/content",async(req,res,next)=>{
  try{
   const file=await service.resolveFile(req.params.fileId);
   if(!file)return res.status(404).json({success:false,code:"STORAGE_FILE_NOT_FOUND",message:"The requested file was not found in configured server storage."});
   res.setHeader("Content-Type",file.mimeType);res.setHeader("Content-Length",String(file.size));res.setHeader("Accept-Ranges","bytes");
   const disposition=req.query.download==="true"?"attachment":"inline";
   res.setHeader("Content-Disposition",disposition+"; filename*=UTF-8''"+encodeURIComponent(file.name));
   const range=req.headers.range;
   if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!match)return res.status(416).end();
    let start=match[1]?Number(match[1]):Math.max(0,file.size-Number(match[2]||0));
    let end=match[2]&&match[1]?Number(match[2]):file.size-1;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||start>=file.size)return res.status(416).end();
    end=Math.min(end,file.size-1);
    res.status(206);res.setHeader("Content-Range",`bytes ${start}-${end}/${file.size}`);res.setHeader("Content-Length",String(end-start+1));
    return createReadStream(file.absolutePath,{start,end}).on("error",next).pipe(res);
   }
   return createReadStream(file.absolutePath).on("error",next).pipe(res);
  }catch(error){logger?.warn?.("storage.file_fetch.failed",{code:error?.code||"STORAGE_FETCH_FAILED"});return next(error);}
 });
 return router;
}
