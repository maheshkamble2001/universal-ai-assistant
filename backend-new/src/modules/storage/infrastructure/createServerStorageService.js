import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";

export const MIME_TYPES=Object.freeze({
 ".avif":"image/avif",".bmp":"image/bmp",".gif":"image/gif",".heic":"image/heic",".jpeg":"image/jpeg",".jpg":"image/jpeg",".png":"image/png",".svg":"image/svg+xml",".webp":"image/webp",
 ".mp4":"video/mp4",".mov":"video/quicktime",".mkv":"video/x-matroska",".webm":"video/webm",".avi":"video/x-msvideo",
 ".aac":"audio/aac",".flac":"audio/flac",".m4a":"audio/mp4",".mp3":"audio/mpeg",".ogg":"audio/ogg",".wav":"audio/wav",
 ".pdf":"application/pdf",".doc":"application/msword",".docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",".odt":"application/vnd.oasis.opendocument.text",".rtf":"application/rtf",
 ".csv":"text/csv",".md":"text/markdown",".txt":"text/plain",".log":"text/plain",".tex":"application/x-tex",".json":"application/json",".ipynb":"application/json",".xml":"application/xml",".yaml":"application/yaml",".yml":"application/yaml",".toml":"application/toml",".ini":"text/plain",
 ".epub":"application/epub+zip",".mhtml":"application/x-mimearchive",".mht":"application/x-mimearchive",".eml":"message/rfc822",".msg":"application/vnd.ms-outlook",".pst":"application/vnd.ms-outlook-pst",".mbox":"application/mbox",".mbx":"application/mbox",
 ".xls":"application/vnd.ms-excel",".xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",".ods":"application/vnd.oasis.opendocument.spreadsheet",
 ".ppt":"application/vnd.ms-powerpoint",".pptx":"application/vnd.openxmlformats-officedocument.presentationml.presentation",".odp":"application/vnd.oasis.opendocument.presentation",
 ".js":"text/javascript",".jsx":"text/javascript",".ts":"text/typescript",".tsx":"text/typescript",".py":"text/x-python",".java":"text/x-java-source",".c":"text/x-c",".cpp":"text/x-c++",".html":"text/html",".css":"text/css",".sql":"application/sql",
 ".7z":"application/x-7z-compressed",".gz":"application/gzip",".rar":"application/vnd.rar",".tar":"application/x-tar",".zip":"application/zip"
});
const HIDDEN_DIRS=new Set(["temporary","metadata"]);
function fileId(relativePath){return createHash("sha256").update(relativePath.split(path.sep).join("/")).digest("hex");}
function categoryFor(relativePath){const top=relativePath.split(path.sep)[0];if(top==="images")return "image";if(top==="videos")return "video";if(top==="audio"||top==="voice")return "audio";if(top==="documents")return "document";if(top==="developer-files")return "developer";if(top==="archives")return "archive";return "other";}
export function mimeFor(filePath, category = null){const extension=path.extname(filePath).toLowerCase();if(extension===".webm"&&category==="audio")return "audio/webm";if(extension===".mp4"&&category==="audio")return "audio/mp4";return MIME_TYPES[extension]||"application/octet-stream";}
function inside(root,candidate){const rel=path.relative(root,candidate);return rel===""||(!rel.startsWith(".."+path.sep)&&rel!==".."&&!path.isAbsolute(rel));}
export function createServerStorageService({rootPath,fileSystem=fs,maxResults=200}={}){
 if(typeof rootPath!=="string"||!rootPath.trim())throw new TypeError("SERVER_STORAGE_ROOT is required.");
 const root=path.resolve(rootPath);
 async function resolveRoot(){const real=await fileSystem.realpath(root);const stat=await fileSystem.stat(real);if(!stat.isDirectory())throw new Error("Configured server storage root is not a directory.");return real;}
 async function scan(){
  const realRoot=await resolveRoot(),items=[];
  async function walk(dir){
   const entries=await fileSystem.readdir(dir,{withFileTypes:true});
   for(const entry of entries){
    if(entry.isSymbolicLink())continue;
    const absolute=path.join(dir,entry.name),relative=path.relative(realRoot,absolute);
    if(!inside(realRoot,absolute))continue;
    if(entry.isDirectory()){if(!HIDDEN_DIRS.has(entry.name))await walk(absolute);continue;}
    if(!entry.isFile())continue;
    const stat=await fileSystem.stat(absolute);
    const category=categoryFor(relative);items.push({id:fileId(relative),name:entry.name,relativePath:relative.split(path.sep).join("/"),category,mimeType:mimeFor(absolute,category),size:stat.size,modifiedAt:stat.mtime.toISOString()});
   }
  }
  await walk(realRoot);return {realRoot,items};
 }
 async function list({query="",category="all",page=1,limit=50}={}){
  const normalized=String(query||"").trim().toLocaleLowerCase();
  const safePage=Math.max(1,Number.parseInt(page,10)||1),safeLimit=Math.min(maxResults,Math.max(1,Number.parseInt(limit,10)||50));
  const {items}=await scan();
  const filtered=items.filter(item=>(!normalized||item.name.toLocaleLowerCase().includes(normalized)||item.relativePath.toLocaleLowerCase().includes(normalized))&&(category==="all"||item.category===category));
  const start=(safePage-1)*safeLimit;
  return {items:filtered.slice(start,start+safeLimit),pagination:{page:safePage,limit:safeLimit,total:filtered.length,hasMore:start+safeLimit<filtered.length}};
 }
 async function resolveFile(id){
  if(typeof id!=="string"||!/^[a-f0-9]{64}$/.test(id))return null;
  const {realRoot,items}=await scan(),item=items.find(candidate=>candidate.id===id);
  if(!item)return null;
  const absolute=path.resolve(realRoot,...item.relativePath.split("/"));
  if(!inside(realRoot,absolute))return null;
  const realFile=await fileSystem.realpath(absolute);
  if(!inside(realRoot,realFile))return null;
  const stat=await fileSystem.stat(realFile);
  if(!stat.isFile())return null;
  return {...item,mimeType:mimeFor(realFile,item.category),absolutePath:realFile,size:stat.size};
 }
 return Object.freeze({list,resolveFile,rootPath:root});
}
