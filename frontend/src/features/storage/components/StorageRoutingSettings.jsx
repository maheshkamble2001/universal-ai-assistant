import {useEffect,useMemo,useState} from "react";
import {secureApiRequest} from "../../../lib/secureTransport.js";

const CATEGORIES=[
  ["image","Images"],["video","Videos"],["audio","Audio"],["voice","Voice"],
  ["document","Documents"],["spreadsheet","Spreadsheets"],["presentation","Presentations"],
  ["developer","Developer files"],["archive","Archives"],["ai-generated","AI generated files"],
];
const quote=(value)=>String(value||"").replace(/\\/g,"\\\\").replace(/"/g,'\\"');

export default function StorageRoutingSettings({providerStatus}){
  const providers=providerStatus?.providers||[];
  const available=providers.map(item=>item.id);
  const [defaultId,setDefaultId]=useState(providerStatus?.selectedProviderId||available[0]||"");
  const [fallbacks,setFallbacks]=useState([]);
  const [categoryMap,setCategoryMap]=useState({});
  const [copied,setCopied]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveMessage,setSaveMessage]=useState("");
  useEffect(()=>{\n    const saved=providerStatus?.persistedRouting||providerStatus?.routing;\n    if(!saved)return;\n    setDefaultId(saved.defaultProviderId||providerStatus?.selectedProviderId||"");\n    setFallbacks(Array.isArray(saved.fallbackProviderIds)?saved.fallbackProviderIds:[]);\n    setCategoryMap(saved.categoryProviderMap&&typeof saved.categoryProviderMap==="object"?saved.categoryProviderMap:{});\n  },[providerStatus?.persistedRouting,providerStatus?.routing,providerStatus?.selectedProviderId]);
  const envText=useMemo(()=>{
    const map=Object.fromEntries(Object.entries(categoryMap).filter(([,id])=>id));
    return [
      "# Storage routing — add these to backend-new/.env",
      `STORAGE_DEFAULT_PROVIDER="${quote(defaultId)}"`,
      `STORAGE_FALLBACK_PROVIDERS="${quote(fallbacks.join(","))}"`,
      `STORAGE_CATEGORY_PROVIDER_MAP='${JSON.stringify(map)}'`,
    ].join("\n");
  },[defaultId,fallbacks,categoryMap]);
  function toggleFallback(id,checked){
    setFallbacks(current=>checked?[...current.filter(value=>value!==id),id]:current.filter(value=>value!==id));
  }
  async function saveRouting(){\n    setSaving(true);setSaveMessage("");\n    try{\n      const routing={defaultProviderId:defaultId,fallbackProviderIds:fallbacks,categoryProviderMap:Object.fromEntries(Object.entries(categoryMap).filter(([,id])=>id))};\n      const result=await secureApiRequest("/storage/providers/routing",{method:"PUT",body:{routing}});\n      setSaveMessage(result?.message||"Routing saved.");\n    }catch(error){setSaveMessage(error?.message||"Could not save routing.");}\n    finally{setSaving(false);}\n  }\n  async function copyConfig(){
    try{await navigator.clipboard.writeText(envText);setCopied(true);window.setTimeout(()=>setCopied(false),1800);}
    catch{setCopied(false);}
  }
  if(!providers.length)return <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">No backend storage providers are registered. Configure at least one provider in the backend environment before setting routing.</section>;
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
    <div><h2 className="font-semibold">Storage Location Routing</h2><p className="mt-1 text-xs text-slate-500">Create a routing configuration for the backend environment. This screen does not change live settings or store credentials.</p></div>
    <div><label className="mb-1 block text-sm font-medium">Default provider</label><select value={defaultId} onChange={event=>setDefaultId(event.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">{available.map(id=><option key={id} value={id}>{id}</option>)}</select></div>
    <div><p className="mb-2 text-sm font-medium">Fallback providers (in priority order)</p><div className="grid gap-2 sm:grid-cols-2">{providers.filter(item=>item.id!==defaultId).map(item=><label key={item.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-700"><input type="checkbox" checked={fallbacks.includes(item.id)} onChange={event=>toggleFallback(item.id,event.target.checked)}/><span>{item.id}</span><span className="ml-auto text-xs text-slate-500">{item.type}</span></label>)}</div><p className="mt-1 text-xs text-slate-500">Fallbacks are tried after the category provider and default provider.</p></div>
    <div><p className="mb-2 text-sm font-medium">Provider by file category (optional)</p><div className="grid gap-3 sm:grid-cols-2">{CATEGORIES.map(([category,label])=><label key={category} className="text-sm"><span className="mb-1 block text-slate-600 dark:text-slate-300">{label}</span><select value={categoryMap[category]||""} onChange={event=>setCategoryMap(current=>({...current,[category]:event.target.value}))} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="">Use default / fallback</option>{available.map(id=><option key={id} value={id}>{id}</option>)}</select></label>)}</div></div>
    <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={saveRouting} disabled={saving||!defaultId} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving?"Saving...":"Save routing"}</button>{saveMessage&&<p role="status" className="text-xs text-slate-600 dark:text-slate-300">{saveMessage}</p>}</div>\n    <div className="rounded-xl bg-slate-950 p-3"><div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-200">Backend .env configuration</span><button type="button" onClick={copyConfig} className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white">{copied?"Copied":"Copy configuration"}</button></div><pre className="overflow-x-auto whitespace-pre-wrap break-all text-xs text-slate-100">{envText}</pre></div>
    <p className="text-xs text-slate-500">After copying, add the values to <code>backend-new/.env</code> and restart the backend. Physical paths and secret keys must be configured separately on the backend; never paste them here.</p>
  </section>;
}
