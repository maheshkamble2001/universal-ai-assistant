import React, { useEffect, useMemo, useState } from "react";
import { parseOds, parseXlsx } from "./SpreadsheetPreview.jsx";
import { decodeRtf } from "../documents/RichDocumentInputEnvironments.jsx";
function bytes(dataUrl) { const payload=String(dataUrl||"").split(",",2)[1]; if(!payload) throw new Error("Version content is unavailable."); const raw=atob(payload); return Uint8Array.from(raw,c=>c.charCodeAt(0)); }
function text(dataUrl) { return new TextDecoder("utf-8").decode(bytes(dataUrl)); }
function columnLabel(index) { let value=index+1,label=""; while(value>0){const remainder=(value-1)%26;label=String.fromCharCode(65+remainder)+label;value=Math.floor((value-1)/26);} return label; }
function compareSheets(a,b) {
 const old=new Map(a.sheets.map(s=>[s.sheetName,s])), next=new Map(b.sheets.map(s=>[s.sheetName,s])), out=[];
 for(const name of new Set([...old.keys(),...next.keys()])) {
  const x=old.get(name), y=next.get(name);
  if(!x){out.push({type:"added-sheet",sheet:name,detail:"Sheet added"});continue;}
  if(!y){out.push({type:"removed-sheet",sheet:name,detail:"Sheet removed"});continue;}
  for(let r=0;r<Math.max(x.rows.length,y.rows.length);r++) for(let c=0;c<Math.max(x.rows[r]?.length||0,y.rows[r]?.length||0);c++){
   const before=String(x.rows[r]?.[c]??""), after=String(y.rows[r]?.[c]??"");
   if(before!==after) out.push({type:!before?"added":!after?"removed":"changed",sheet:name,cell:`${columnLabel(c)}${r+1}`,before,after});
  }
 }
 return out;
}
async function extractOdtText(dataUrl) {
 const input=bytes(dataUrl),view=new DataView(input.buffer,input.byteOffset,input.byteLength);
 const start=Math.max(0,input.length-65557);let end=-1;
 for(let offset=input.length-22;offset>=start;offset-=1){if(view.getUint32(offset,true)===0x06054b50){end=offset;break;}}
 if(end<0)throw new Error("Invalid ODT ZIP directory.");
 const count=view.getUint16(end+10,true),centralOffset=view.getUint32(end+16,true),centralSize=view.getUint32(end+12,true);
 if(!count||count>500||count===0xffff||centralOffset+centralSize>end)throw new Error("ODT package exceeds supported limits.");
 let cursor=centralOffset,xmlBytes=null;const decoder=new TextDecoder("utf-8",{fatal:true});
 for(let i=0;i<count;i+=1){
  if(cursor+46>input.length||view.getUint32(cursor,true)!==0x02014b50)throw new Error("ODT central directory is malformed.");
  const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true),compressedSize=view.getUint32(cursor+20,true),size=view.getUint32(cursor+24,true);
  const nameLength=view.getUint16(cursor+28,true),extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true),localOffset=view.getUint32(cursor+42,true);
  const name=decoder.decode(input.subarray(cursor+46,cursor+46+nameLength));cursor+=46+nameLength+extraLength+commentLength;
  if(name!=="content.xml")continue;
  if(flags&1||![0,8].includes(method)||size>10485760||compressedSize>input.length)throw new Error("ODT content.xml uses unsupported compression or exceeds limits.");
  if(localOffset+30>input.length||view.getUint32(localOffset,true)!==0x04034b50)throw new Error("ODT local entry header is malformed.");
  const dataOffset=localOffset+30+view.getUint16(localOffset+26,true)+view.getUint16(localOffset+28,true);
  if(dataOffset+compressedSize>input.length)throw new Error("ODT content.xml is truncated.");
  const compressed=input.subarray(dataOffset,dataOffset+compressedSize);
  if(method===0)xmlBytes=compressed.slice();else{if(typeof DecompressionStream==="undefined")throw new Error("This browser cannot decompress ODT packages.");const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));xmlBytes=new Uint8Array(await new Response(stream).arrayBuffer());}
  if(xmlBytes.length!==size)throw new Error("ODT content.xml size validation failed.");
  break;
 }
 if(!xmlBytes)throw new Error("ODT content.xml was not found.");
 const xml=decoder.decode(xmlBytes);
 if(xml.includes("<!DOCTYPE")||xml.includes("<!ENTITY"))throw new Error("ODT XML external declarations are not allowed.");
 const parsed=new DOMParser().parseFromString(xml,"application/xml");
 if(parsed.querySelector("parsererror"))throw new Error("ODT content.xml is malformed.");
 const nodes=Array.from(parsed.getElementsByTagNameNS("*","p")).concat(Array.from(parsed.getElementsByTagNameNS("*","h")));
 return nodes.map(node=>node.textContent||"").join("\n");
}
function compareText(a,b) {
 const x=a.split(/\r\n|\r|\n/),y=b.split(/\r\n|\r|\n/);
 if((x.length+1)*(y.length+1)>1500000){const out=[];for(let i=0;i<Math.max(x.length,y.length);i++)if(x[i]!==y[i])out.push({type:x[i]===undefined?"added":y[i]===undefined?"removed":"changed",line:i+1,before:x[i]??"",after:y[i]??""});return out;}
 const width=y.length+1,table=new Uint32Array((x.length+1)*width);
 for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)table[i*width+j]=x[i]===y[j]?table[(i+1)*width+j+1]+1:Math.max(table[(i+1)*width+j],table[i*width+j+1]);
 const ops=[];let i=0,j=0;while(i<x.length||j<y.length){
  if(i<x.length&&j<y.length&&x[i]===y[j]){i++;j++;continue;}
  if(j<y.length&&(i===x.length||table[i*width+j+1]>=table[(i+1)*width+j]))ops.push({type:"added",line:j+1,after:y[j++ ]});
  else ops.push({type:"removed",line:i+1,before:x[i++]});
 }
 const out=[];for(let k=0;k<ops.length;k++){const current=ops[k],next=ops[k+1];if(current.type==="removed"&&next?.type==="added"){out.push({type:"changed",line:next.line,before:current.before,after:next.after});k++;}else out.push(current);}return out;
}
export default function VersionComparison({left,right,onClose}) {
 const [result,setResult]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(true);
 useEffect(()=>{let active=true;(async()=>{try{
  const name=left.fileName||right.fileName||""; let changes,kind;
  if(/\.(xlsx|ods)$/i.test(name)){const parse=/\.ods$/i.test(name)?parseOds:parseXlsx;const [a,b]=await Promise.all([parse(bytes(left.dataUrl)),parse(bytes(right.dataUrl))]);changes=compareSheets(a,b);kind="Spreadsheet cell comparison";}
  else if(/\.odt$/i.test(name)){const [a,b]=await Promise.all([extractOdtText(left.dataUrl),extractOdtText(right.dataUrl)]);changes=compareText(a,b);kind="ODT paragraph comparison";}
  else if(/\.(rtf|txt|md|log|ya?ml|sql|tex|html|css|js|jsx|ts|tsx|json|xml|csv)$/i.test(name)){const decode=item=>{const raw=text(item.dataUrl);return /\.rtf$/i.test(item.fileName||"")?decodeRtf(raw):raw;};changes=compareText(decode(left),decode(right));kind="Text line comparison";}
  else throw new Error("या file format साठी content-level comparison उपलब्ध नाही. Download करून तुलना करा.");
  if(active)setResult({changes,kind});
 }catch(e){if(active)setError(e.message||"Unable to compare versions.");}finally{if(active)setBusy(false);}})();return()=>{active=false;};},[left,right]);
 const counts=useMemo(()=>(result?.changes||[]).reduce((a,x)=>(a[x.type]=(a[x.type]||0)+1,a),{}),[result]);
 return <section className="mt-3 rounded-xl border border-sky-800/70 bg-sky-950/10 p-3" aria-label="Version comparison">
  <header className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-sky-200">Version comparison</h3><p className="text-[11px] text-gray-400">v{left.versionNumber||1} → v{right.versionNumber||1} · {result?.kind||"Preparing comparison"}</p></div><button type="button" onClick={onClose} className="rounded-md border border-gray-700 px-2 py-1 text-xs text-gray-300">Close</button></header>
  {busy?<p className="py-5 text-xs text-gray-400">Comparing versions…</p>:error?<p role="alert" className="py-3 text-xs text-amber-300">{error}</p>:<>
   <div className="my-3 flex flex-wrap gap-2 text-[11px]"><span className="rounded bg-gray-800 px-2 py-1 text-gray-200">{result.changes.length} differences</span><span className="rounded bg-emerald-950 px-2 py-1 text-emerald-200">{counts.added||counts["added-sheet"]||0} added</span><span className="rounded bg-red-950 px-2 py-1 text-red-200">{counts.removed||counts["removed-sheet"]||0} removed</span><span className="rounded bg-amber-950 px-2 py-1 text-amber-200">{counts.changed||0} changed</span></div>
   {!result.changes.length?<p className="py-5 text-center text-xs text-gray-400">No differences found in the supported preview range.</p>:<div className="max-h-72 space-y-2 overflow-auto">{result.changes.slice(0,500).map((d,i)=><article key={i} className="rounded-lg border border-gray-800 bg-gray-950/70 p-2 text-[11px]"><div className="mb-1 flex gap-2"><b className="text-sky-200">{d.sheet?`${d.sheet} · ${d.cell||""}`:`Line ${d.line||""}`}</b><span className="text-gray-500">{d.type}</span></div>{d.detail?<p className="text-gray-300">{d.detail}</p>:<><p className="whitespace-pre-wrap break-words text-red-300">− {d.before||"(empty)"}</p><p className="whitespace-pre-wrap break-words text-emerald-300">+ {d.after||"(empty)"}</p></>}</article>)}{result.changes.length>500&&<p className="text-center text-[10px] text-gray-500">Showing first 500 differences.</p>}</div>}
  </>}
 </section>;
}