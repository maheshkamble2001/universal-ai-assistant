const DB_NAME="uaa-local-storage",STORE_NAME="directory-handles",HANDLE_KEY="selected-root";
const DIRECTORY_LAYOUT=["images/original","images/thumbnails","videos/original","videos/thumbnails","audio/original","audio/processed","voice/original","voice/processed","documents/pdf","documents/word","documents/spreadsheets","documents/presentations","documents/text","developer-files","archives","temporary","previews","metadata"];
const MIME_CATEGORY=(file)=>{const type=file.type||"",ext=file.name.split(".").pop().toLowerCase();if(type.startsWith("image/"))return"image";if(type.startsWith("video/"))return"video";if(type.startsWith("audio/"))return"audio";if(type.includes("pdf")||/^(docx?|odt|rtf|xlsx?|ods|pptx?|odp|txt|md|csv)$/.test(ext))return"document";if(/^(js|jsx|ts|tsx|py|java|c|cpp|h|go|rs|php|sql|html|css|json|yaml|yml)$/.test(ext))return"developer";if(/^(zip|7z|rar|tar|gz)$/.test(ext))return"archive";return"other";};
function openDb(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB_NAME,1);request.onupgradeneeded=()=>request.result.createObjectStore(STORE_NAME);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function handleStore(mode,handle){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,mode),store=tx.objectStore(STORE_NAME);if(mode==="readwrite")store.put(handle,HANDLE_KEY);else{const req=store.get(HANDLE_KEY);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);}tx.oncomplete=()=>{db.close();if(mode==="readwrite")resolve(true);};tx.onerror=()=>{db.close();reject(tx.error);};});}
async function ensurePermission(handle,write=false){const descriptor={mode:write?"readwrite":"read"};let permission=await handle.queryPermission(descriptor);if(permission!=="granted")permission=await handle.requestPermission(descriptor);if(permission!=="granted")throw new Error("Folder permission was not granted.");return true;}
async function ensureDirectory(root,relativePath){let current=root;for(const part of relativePath.split("/"))current=await current.getDirectoryHandle(part,{create:true});return current;}
export async function chooseLocalStorageDirectory(){if(!("showDirectoryPicker"in window))throw new Error("This browser does not support folder access. Use the latest Chrome or Edge over HTTPS or localhost.");const handle=await window.showDirectoryPicker({id:"uaa-local-storage",mode:"readwrite"});await ensurePermission(handle,true);await handleStore("readwrite",handle);for(const directory of DIRECTORY_LAYOUT)await ensureDirectory(handle,directory);return{ name:handle.name,createdDirectories:DIRECTORY_LAYOUT.length};}
export async function reconnectLocalStorageDirectory(){const handle=await handleStore("readonly");if(!handle)return null;await ensurePermission(handle,false);return{name:handle.name};}
export async function listLocalStorageFiles({query="",category="all",limit=300}={}){const root=await handleStore("readonly");if(!root)throw new Error("Select a local storage folder first.");await ensurePermission(root,false);const items=[],normalized=String(query).trim().toLowerCase();async function walk(directory,relative=""){for await(const [name,entry]of directory.entries()){if(entry.kind==="directory"){if(["temporary","metadata"].includes(name))continue;await walk(entry,relative?relative+"/"+name:name);continue;}const file=await entry.getFile(),path=relative?relative+"/"+name:name,kind=MIME_CATEGORY(file);if(normalized&&!name.toLowerCase().includes(normalized)&&!path.toLowerCase().includes(normalized))continue;if(category!=="all"&&kind!==category)continue;items.push({id:path,name,path,category:kind,mimeType:file.type||"application/octet-stream",size:file.size,modifiedAt:new Date(file.lastModified).toISOString(),handle:entry,file});if(items.length>=limit)return;}}await walk(root);return items.sort((a,b)=>b.modifiedAt.localeCompare(a.modifiedAt));}
export async function readLocalStorageFile(relativePath){const root=await handleStore("readonly");if(!root)throw new Error("Select a local storage folder first.");await ensurePermission(root,false);const parts=String(relativePath).split("/");if(!parts.length||parts.some(part=>!part||part==="."||part===".."))throw new Error("Invalid relative file path.");let directory=root;for(const part of parts.slice(0,-1))directory=await directory.getDirectoryHandle(part);const handle=await directory.getFileHandle(parts.at(-1));return handle.getFile();}
export async function writeLocalStorageFile(relativePath,file){const root=await handleStore("readwrite");if(!root)throw new Error("Select a local storage folder first.");await ensurePermission(root,true);const parts=String(relativePath).split("/");if(!parts.length||parts.some(part=>!part||part==="."||part===".."))throw new Error("Invalid relative file path.");const directory=parts.length>1?await ensureDirectory(root,parts.slice(0,-1).join("/")):root;const handle=await directory.getFileHandle(parts.at(-1),{create:true});const writable=await handle.createWritable();try{await writable.write(file);}finally{await writable.close();}return true;}
export async function getLocalStorageDirectoryName(){const handle=await handleStore("readonly");return handle?.name||null;}


function decodeStorageAttachment(item) {
  // Persist the original attachment bytes when present. textContent is
  // extracted preview text and may not represent the uploaded file format.
  if (typeof item.dataUrl !== "string" && typeof item.textContent === "string") {
    return new Blob([item.textContent], { type: item.mimeType || "text/plain;charset=utf-8" });
  }
  if (typeof item.dataUrl !== "string") throw new Error("Attachment content is unavailable for storage.");
  const match = /^data:([^;,]+)?(;base64)?,([\\s\\S]*)$/.exec(item.dataUrl);
  if (!match) throw new Error("Attachment data URL is invalid.");
  const mimeType = item.mimeType || match[1] || "application/octet-stream";
  if (match[2]) {
    const binary = atob(match[3]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: mimeType });
  }
  return new Blob([decodeURIComponent(match[3])], { type: mimeType });
}

function safeStorageFileName(value) {
  const name = String(value || "attachment").normalize("NFKC")
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/^\.+/, "")
    .trim();
  return (name || "attachment").slice(0, 180);
}

/**
 * Persist Chat AI attachments in the user-selected local storage folder.
 * It never prompts for permission during message submission: the user must
 * grant/reconnect folder access from Storage Management first.
 */
export async function persistChatAttachmentsToLocalStorage(attachments = []) {
  const root = await handleStore("readonly");
  if (!attachments.length) return [];
  if (!root) throw new Error("Select your Storage folder in Storage Manager before sending file attachments.");
  const permission = await root.queryPermission({ mode: "readwrite" });
  if (permission !== "granted") {
    throw new Error("Your Storage folder needs permission. Open Storage Manager and reconnect the selected folder, then send the message again.");
  }

  const saved = [];
  const now = new Date();
  const datePath = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  for (const item of attachments) {
    const categoryPath = DIRECTORY_LAYOUT.includes(item.storageDirectory)
      ? item.storageDirectory
      : "documents/text";
    const directory = await ensureDirectory(root, `${categoryPath}/${datePath}`);
    const blob = decodeStorageAttachment(item);
    const fileName = safeStorageFileName(item.fileName);
    const uniqueName = `${Date.now()}-${globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)}-${fileName}`;
    const fileHandle = await directory.getFileHandle(uniqueName, { create: true });
    const writable = await fileHandle.createWritable();
    try { await writable.write(blob); }
    finally { await writable.close(); }
    const relativePath = `${categoryPath}/${datePath}/${uniqueName}`;
    saved.push({
      id: relativePath,
      provider: "local-browser",
      relativePath,
      fileName: fileName,
      mimeType: blob.type || item.mimeType || "application/octet-stream",
      size: blob.size,
      category: categoryPath.split("/")[0],
    });
  }
  return saved;
}
