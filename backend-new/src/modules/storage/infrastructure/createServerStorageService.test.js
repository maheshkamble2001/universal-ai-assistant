import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {createServerStorageService} from "./createServerStorageService.js";
import {createStorageDirectoryStructure} from "./directoryStructureManager.js";

test("server storage browses files, filters categories and resolves opaque file ids",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"uaa-storage-"));
 try{
  await createStorageDirectoryStructure({rootPath:root});
  await fs.writeFile(path.join(root,"images","original","photo.png"),Buffer.from([1,2,3]));
  await fs.writeFile(path.join(root,"documents","pdf","guide.pdf"),"pdf");
  const service=createServerStorageService({rootPath:root});
  const all=await service.list({limit:10});
  assert.equal(all.pagination.total,2);
  const images=await service.list({category:"image"});
  assert.equal(images.items.length,1);
  assert.equal(images.items[0].mimeType,"image/png");
  const fetched=await service.resolveFile(images.items[0].id);
  assert.equal(fetched.name,"photo.png");
  assert.equal(await fs.readFile(fetched.absolutePath).then(b=>b.length),3);
 } finally{await fs.rm(root,{recursive:true,force:true});}
});

test("server storage search is case-insensitive and pagination is bounded",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"uaa-storage-"));
 try{
  await createStorageDirectoryStructure({rootPath:root});
  await fs.writeFile(path.join(root,"developer-files","Readme.MD"),"hello");
  const service=createServerStorageService({rootPath:root,maxResults:5});
  const result=await service.list({query:"readme",limit:1});
  assert.equal(result.items.length,1);
  assert.equal(result.items[0].category,"developer");
  assert.equal(result.pagination.total,1);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test("server storage does not resolve unknown ids or follow symlinks",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"uaa-storage-"));
 const outside=await fs.mkdtemp(path.join(os.tmpdir(),"uaa-outside-"));
 try{
  await createStorageDirectoryStructure({rootPath:root});
  await fs.writeFile(path.join(outside,"secret.txt"),"secret");
  let symlinkSupported=true;
  try{
   await fs.symlink(path.join(outside,"secret.txt"),path.join(root,"developer-files","linked-secret.txt"));
  }catch(error){
   if(process.platform==="win32"&&["EPERM","EACCES"].includes(error?.code))symlinkSupported=false;
   else throw error;
  }
  const service=createServerStorageService({rootPath:root});
  assert.equal(await service.resolveFile("a".repeat(64)),null);
  if(symlinkSupported){
   const result=await service.list({category:"developer"});
   assert.equal(result.items.length,0);
  }
 }finally{
  await fs.rm(root,{recursive:true,force:true});
  await fs.rm(outside,{recursive:true,force:true});
 }
});

test("server storage classifies recorded webm files under audio and preserves audio MIME type",async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"uaa-audio-storage-"));
 try{
  await createStorageDirectoryStructure({rootPath:root});
  await fs.writeFile(path.join(root,"audio","original","recording.webm"),Buffer.from("audio bytes"));
  const service=createServerStorageService({rootPath:root});
  const audio=await service.list({category:"audio"});
  assert.equal(audio.items.length,1);
  assert.equal(audio.items[0].category,"audio");
  assert.equal(audio.items[0].mimeType,"audio/webm");
  const fetched=await service.resolveFile(audio.items[0].id);
  assert.equal(fetched.mimeType,"audio/webm");
  assert.equal(await fs.readFile(fetched.absolutePath,"utf8"),"audio bytes");
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
