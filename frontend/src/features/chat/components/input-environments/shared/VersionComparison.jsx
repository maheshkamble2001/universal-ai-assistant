import React, { useEffect, useMemo, useState } from "react";
import { parseOds, parseXlsx } from "./SpreadsheetPreview.jsx";
import { decodeRtf } from "../documents/RichDocumentInputEnvironments.jsx";
function bytes(dataUrl) { const payload=String(dataUrl||"").split(",",2)[1]; if(!payload) throw new Error("Version content is unavailable."); const raw=atob(payload); return Uint8Array.from(raw,c=>c.charCodeAt(0)); }
function text(dataUrl) { return new TextDecoder("utf-8").decode(bytes(dataUrl)); }
function columnLabel(index) { let value=index+1,label=""; while(value>0){const remainder=(value-1)%26;label=String.fromCharCode(65+remainder)+label;value=Math.floor((value-1)/26);} return label; }
function compareSheets(a,b) {
 const old=new Map(a.sheets.map(s=>[s.sheetName,s])),next=new Map(b.sheets.map(s=>[s.sheetName,s])),out=[];
 for(const name of new Set([...old.keys(),...next.keys()])){
  const x=old.get(name),y=next.get(name);
  if(!x){out.push({type:"added-sheet",sheet:name,detail:"Sheet added"});continue;}
  if(!y){out.push({type:"removed-sheet",sheet:name,detail:"Sheet removed"});continue;}
  const before=x.rows||[],after=y.rows||[],key=row=>JSON.stringify(row||[]),columns=alignColumns(before,after);
  columns.added.forEach(col=>out.push({type:"added-column",sheet:name,cell:"Column "+columnLabel(col),detail:"Column added: "+after.map(row=>row?.[col]??"").filter(Boolean).slice(0,8).join(" | ")}));
  columns.removed.forEach(col=>out.push({type:"removed-column",sheet:name,cell:"Column "+columnLabel(col),detail:"Column removed: "+before.map(row=>row?.[col]??"").filter(Boolean).slice(0,8).join(" | ")}));
  if((before.length+1)*(after.length+1)>250000){
   for(let r=0;r<Math.max(before.length,after.length);r++)compareMappedRow(before[r],after[r],r,r,name,out,columns);
   continue;
  }
  const width=after.length+1,dp=new Uint32Array((before.length+1)*width);
  for(let i=before.length-1;i>=0;i--)for(let j=after.length-1;j>=0;j--)dp[i*width+j]=key(before[i])===key(after[j])?dp[(i+1)*width+j+1]+1:Math.max(dp[(i+1)*width+j],dp[i*width+j+1]);
  let i=0,j=0;
  while(i<before.length||j<after.length){
   if(i<before.length&&j<after.length&&key(before[i])===key(after[j])){compareMappedRow(before[i],after[j],i,j,name,out,columns);i++;j++;continue;}
   if(j<after.length&&(i===before.length||dp[i*width+j+1]>=dp[(i+1)*width+j])){out.push({type:"added-row",sheet:name,cell:"Row "+(j+1),detail:"Row added: "+(after[j]||[]).join(" | ")});j++;}
   else{out.push({type:"removed-row",sheet:name,cell:"Row "+(i+1),detail:"Row removed: "+(before[i]||[]).join(" | ")});i++;}
  }
 }
 return out;
}
function alignColumns(beforeRows,afterRows) {
 const widthOf=rows=>rows.reduce((max,row)=>Math.max(max,row?.length||0),0);
 const oldWidth=widthOf(beforeRows),newWidth=widthOf(afterRows);
 const signature=(rows,index)=>JSON.stringify(rows.map(row=>row?.[index]??""));
 if((oldWidth+1)*(newWidth+1)>250000)return {pairs:Array.from({length:Math.min(oldWidth,newWidth)},(_,i)=>[i,i]),added:Array.from({length:Math.max(0,newWidth-oldWidth)},(_,i)=>oldWidth+i),removed:Array.from({length:Math.max(0,oldWidth-newWidth)},(_,i)=>newWidth+i),fallback:true};
 const oldKeys=Array.from({length:oldWidth},(_,i)=>signature(beforeRows,i));
 const newKeys=Array.from({length:newWidth},(_,i)=>signature(afterRows,i));
 const stride=newWidth+1,dp=new Uint32Array((oldWidth+1)*stride);
 for(let i=oldWidth-1;i>=0;i--)for(let j=newWidth-1;j>=0;j--)dp[i*stride+j]=oldKeys[i]===newKeys[j]?dp[(i+1)*stride+j+1]+1:Math.max(dp[(i+1)*stride+j],dp[i*stride+j+1]);
 const pairs=[],added=[],removed=[];let i=0,j=0;
 while(i<oldWidth||j<newWidth){
  if(i<oldWidth&&j<newWidth&&oldKeys[i]===newKeys[j]){pairs.push([i++,j++]);continue;}
  if(j<newWidth&&(i===oldWidth||dp[i*stride+j+1]>=dp[(i+1)*stride+j]))added.push(j++);
  else removed.push(i++);
 }
 return {pairs,added,removed,fallback:false};
}
function compareMappedRow(before,after,oldIndex,newIndex,sheet,out,alignment){
 if(alignment.fallback){compareRow(before,after,oldIndex,newIndex,sheet,out);return;}
 for(const [oldCol,newCol] of alignment.pairs){
  const left=String(before?.[oldCol]??""),right=String(after?.[newCol]??"");
  if(left!==right)out.push({type:!left?"added":!right?"removed":"changed",sheet,cell:columnLabel(newCol)+(newIndex+1),before:left,after:right});
 }
}
function compareRow(before,after,oldIndex,newIndex,sheet,out){
 for(let col=0;col<Math.max(before?.length||0,after?.length||0);col++){
  const left=String(before?.[col]??""),right=String(after?.[col]??"");
  if(left!==right)out.push({type:!left?"added":!right?"removed":"changed",sheet,cell:columnLabel(col)+(newIndex+1),before:left,after:right});
 }
}
async function extractOdtText(dataUrl) {
 const input=bytes(dataUrl),view=new DataView(input.buffer,input.byteOffset,input.byteLength);
 const min=Math.max(0,input.length-65557);let end=-1;
 for(let i=input.length-22;i>=min;i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}
 if(end<0)throw new Error("Invalid ODT archive: ZIP directory was not found.");
 const count=view.getUint16(end+10,true),directorySize=view.getUint32(end+12,true),directoryOffset=view.getUint32(end+16,true);
 if(count>500||directoryOffset+directorySize>input.length)throw new Error("ODT archive exceeds the supported limits.");
 let offset=directoryOffset,entry=null;
 for(let i=0;i<count;i++){
  if(offset+46>input.length||view.getUint32(offset,true)!==0x02014b50)throw new Error("Invalid ODT ZIP directory.");
  const method=view.getUint16(offset+10,true),compressed=view.getUint32(offset+20,true),uncompressed=view.getUint32(offset+24,true),nameLength=view.getUint16(offset+28,true),extraLength=view.getUint16(offset+30,true),commentLength=view.getUint16(offset+32,true),localOffset=view.getUint32(offset+42,true);
  if(offset+46+nameLength+extraLength+commentLength>input.length)throw new Error("Invalid ODT ZIP entry.");
  const name=new TextDecoder().decode(input.slice(offset+46,offset+46+nameLength));
  if(name==="content.xml"){
   if(uncompressed>10*1024*1024)throw new Error("ODT content exceeds the 10 MB extraction limit.");
   if(uncompressed>0&&compressed===0)throw new Error("Invalid ODT compression metadata.");
   if(compressed>0&&uncompressed/compressed>1000)throw new Error("ODT compression ratio exceeds the supported safety limit.");
   entry={method,compressed,uncompressed,localOffset};
  }
  offset+=46+nameLength+extraLength+commentLength;
 }
 if(!entry||entry.compressed>10*1024*1024)throw new Error("ODT content.xml is missing or too large.");
 const local=entry.localOffset;
 if(local+30>input.length||view.getUint32(local,true)!==0x04034b50)throw new Error("Invalid ODT content entry.");
 const nameLength=view.getUint16(local+26,true),extraLength=view.getUint16(local+28,true),start=local+30+nameLength+extraLength,finish=start+entry.compressed;
 if(finish>input.length)throw new Error("Invalid ODT content bounds.");
 const compressed=input.slice(start,finish);let raw;
 if(entry.method===0)raw=compressed;
 else if(entry.method===8){
  if(typeof DecompressionStream==="undefined")throw new Error("This browser cannot decompress ODT content.");
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  raw=new Uint8Array(await new Response(stream).arrayBuffer());
 }else throw new Error("Unsupported ODT compression method.");
 if(raw.length>10*1024*1024)throw new Error("ODT content exceeds the 10 MB extraction limit.");
 const xml=new TextDecoder("utf-8",{fatal:true}).decode(raw);
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error("Unsafe ODT XML declarations are not supported.");
 const document=new DOMParser().parseFromString(xml,"application/xml");
 if(document.querySelector("parsererror"))throw new Error("ODT content.xml is malformed.");
 return Array.from(document.getElementsByTagName("*")).filter(node=>/^(p|h)$/.test(node.localName)).map(node=>node.textContent||"").join("\n");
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
   <div className="my-3 flex flex-wrap gap-2 text-[11px]"><span className="rounded bg-gray-800 px-2 py-1 text-gray-200">{result.changes.length} differences</span><span className="rounded bg-emerald-950 px-2 py-1 text-emerald-200">{(counts.added||0)+(counts["added-sheet"]||0)+(counts["added-row"]||0)+(counts["added-column"]||0)} added</span><span className="rounded bg-red-950 px-2 py-1 text-red-200">{(counts.removed||0)+(counts["removed-sheet"]||0)+(counts["removed-row"]||0)+(counts["removed-column"]||0)} removed</span><span className="rounded bg-amber-950 px-2 py-1 text-amber-200">{counts.changed||0} changed</span></div>
   {!result.changes.length?<p className="py-5 text-center text-xs text-gray-400">No differences found in the supported preview range.</p>:<div className="max-h-72 space-y-2 overflow-auto">{result.changes.slice(0,500).map((d,i)=><article key={i} className="rounded-lg border border-gray-800 bg-gray-950/70 p-2 text-[11px]"><div className="mb-1 flex gap-2"><b className="text-sky-200">{d.sheet?`${d.sheet} · ${d.cell||""}`:`Line ${d.line||""}`}</b><span className="text-gray-500">{d.type}</span></div>{d.detail?<p className="text-gray-300">{d.detail}</p>:<><p className="whitespace-pre-wrap break-words text-red-300">− {d.before||"(empty)"}</p><p className="whitespace-pre-wrap break-words text-emerald-300">+ {d.after||"(empty)"}</p></>}</article>)}{result.changes.length>500&&<p className="text-center text-[10px] text-gray-500">Showing first 500 differences.</p>}</div>}
  </>}
 </section>;
}