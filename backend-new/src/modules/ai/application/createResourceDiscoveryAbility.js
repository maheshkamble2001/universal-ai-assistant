const RESOURCE_DOMAINS = Object.freeze([
  "AI_PROVIDERS_AND_MODELS", "TOOLS_AND_INTEGRATIONS", "UTILITIES_AND_FUNCTIONALITIES",
  "APIS_AND_EXTERNAL_SERVICES", "KNOWLEDGE_AND_DATA_SOURCES", "STORAGE_AND_DATABASES",
  "AUTOMATION_AND_EXECUTION", "COMMUNICATION_AND_COLLABORATION", "DEVELOPMENT_AND_CODE",
  "MEDIA_AND_CONTENT", "RESEARCH_AND_DISCOVERY", "SECURITY_AND_IDENTITY",
  "MONITORING_AND_ANALYTICS", "HUMAN_EXPERTISE_AND_SERVICES", "INFRASTRUCTURE_AND_DEPLOYMENT"
]);
const MAX_CANDIDATES = 60;
function fail(message, code, statusCode = 400) { throw Object.assign(new Error(message), { code, statusCode }); }
function clean(value, max = 500, required = false) {
  if (typeof value !== "string") { if (required) fail("A required text field is missing.", "RESOURCE_DISCOVERY_INVALID"); return ""; }
  const result = value.trim();
  if (required && !result) fail("A required text field is missing.", "RESOURCE_DISCOVERY_INVALID");
  if (result.length > max) fail("A resource discovery field is too long.", "RESOURCE_DISCOVERY_INVALID");
  return result;
}
function extractText(response) {
  for (const value of [response, response?.reply, response?.text, response?.output_text, response?.content, response?.message?.content]) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (Array.isArray(value)) { const joined=value.map(x=>typeof x==="string"?x:x?.text||"").filter(Boolean).join("\n"); if(joined.trim()) return joined.trim(); }
  }
  return "";
}
function parseJson(value) {
  const source=value.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"").trim();
  try { return JSON.parse(source); } catch { const a=source.indexOf("{"), b=source.lastIndexOf("}"); if(a>=0&&b>a){try{return JSON.parse(source.slice(a,b+1));}catch{}} return null; }
}
function normalize(value) {
  if(!value||typeof value!=="object"||!Array.isArray(value.candidates)) fail("Main AI returned an invalid resource discovery result.","RESOURCE_DISCOVERY_RESPONSE_INVALID",502);
  if(value.candidates.length>MAX_CANDIDATES) fail("Main AI returned too many resource candidates.","RESOURCE_DISCOVERY_RESPONSE_INVALID",502);
  const seen=new Set();
  const candidates=value.candidates.map((item,index)=>{
    if(!item||typeof item!=="object"||Array.isArray(item)) fail("A resource candidate is invalid.","RESOURCE_DISCOVERY_RESPONSE_INVALID",502);
    const domain=clean(item.domain,80,true).toUpperCase();
    if(!RESOURCE_DOMAINS.includes(domain)) fail("A resource candidate has an unsupported domain.","RESOURCE_DISCOVERY_RESPONSE_INVALID",502);
    const name=clean(item.name,180,true), capability=clean(item.capability,240,true);
    const key=(domain+":"+capability).toLowerCase();
    if(seen.has(key)) fail("Duplicate resource capability candidates were returned.","RESOURCE_DISCOVERY_RESPONSE_INVALID",502);
    seen.add(key);
    const relevance=["TASK_REQUIRED","GENERAL_CAPABILITY","FUTURE_OPTION"].includes(String(item.relevance||"").toUpperCase())?String(item.relevance).toUpperCase():"GENERAL_CAPABILITY";
    const priority=["CRITICAL","HIGH","MEDIUM","LOW"].includes(String(item.priority||"").toUpperCase())?String(item.priority).toUpperCase():"MEDIUM";
    return Object.freeze({candidateId:"resource-candidate-"+(index+1),domain,name,capability,description:clean(item.description,700,true),useCases:Object.freeze(Array.isArray(item.useCases)?item.useCases.slice(0,5).map(x=>clean(x,240,true)):[]),relevance,priority,collectionRequest:{requestType:"RESOURCE_COLLECTION",scope:"GLOBAL_RESOURCE_ECOSYSTEM",domain,resourceName:name,capability,status:"ADMIN_REVIEW_REQUIRED"}});
  });
  return Object.freeze({discovered:true,scope:"GLOBAL_RESOURCE_ECOSYSTEM",domains:RESOURCE_DOMAINS,candidates:Object.freeze(candidates),adminCollectionRequests:Object.freeze(candidates.map(x=>x.collectionRequest)),policy:Object.freeze({requestsForFutureCapabilities:true,adminCollectsAndConfigures:true,adminVerifiesBeforeAvailability:false,testingRequiredForCollectionCompletion:false,resourcesAutomaticallyAssigned:false,credentialsIncluded:false})});
}
/**
 * Discovers a broad, reusable resource ecosystem, not just resources required by
 * the current task. It produces Admin collection request proposals; persistence
 * and Admin workflow are injected separately.
 */
export function createResourceDiscoveryAbility({mainAIService}={}) {
  if(!mainAIService||typeof mainAIService.generate!=="function") throw new TypeError("Main AI service is required.");
  return Object.freeze({
    async discover({task=null,context="",existingCapabilities=[],responseLanguage="auto",requestId=null,onProgress=null}={}) {
      const taskText=task==null?"":clean(task,8000), safeContext=clean(context,4000);
      if(!Array.isArray(existingCapabilities)||existingCapabilities.length>300) fail("existingCapabilities must be an array of at most 300 entries.","RESOURCE_DISCOVERY_INVALID");
      const inventory=existingCapabilities.map(x=>clean(x,240,true));
      const report=async(progress,stage)=>{try{await onProgress?.({progress,stage});}catch{}};
      await report(5,"Preparing resource ecosystem discovery");
      const prompt=[
        "You are Aether's Resource Discovery Ability. Discover a broad, reusable resource ecosystem for Admin to collect and configure.",
        "This is NOT limited to the current task. Include generally useful and future-facing resources across every domain in the supplied domain list, while avoiding speculative product claims.",
        "Identify concrete resource categories, capabilities, example resource names, and use cases. Include providers/models, tools, integrations, utilities, functionalities, APIs, knowledge/data sources, storage/databases, automation, communication, development, media, research, security, analytics, human expertise, and infrastructure.",
        "Do not claim a resource is already available. Do not include credentials, secrets, or instructions to bypass permissions. Admin must review, collect and configure each resource. Testing is not a prerequisite for marking the collection request complete; task assignment remains a separate Admin decision.",
        "Avoid duplicates in the existing inventory. Return up to 60 high-value candidates, spread across the domains where relevant. Use TASK_REQUIRED only when the current task genuinely needs it; GENERAL_CAPABILITY for reusable capability; FUTURE_OPTION for optional future value.",
        "Return exactly JSON: {\"candidates\":[{\"domain\":\"one supplied domain\",\"name\":\"resource category or named resource\",\"capability\":\"specific capability\",\"description\":\"why it is useful\",\"useCases\":[\"use case\"],\"relevance\":\"TASK_REQUIRED|GENERAL_CAPABILITY|FUTURE_OPTION\",\"priority\":\"CRITICAL|HIGH|MEDIUM|LOW\"}]}",
        "Domains:",RESOURCE_DOMAINS.join(", "),
        "Current task:",taskText||"[general ecosystem discovery]",
        "Context:",safeContext||"[none]",
        "Already known capabilities:",JSON.stringify(inventory)
      ].join("\n\n");
      const generated=await mainAIService.generate({message:prompt,mode:"main",responseLanguage,maxOutputTokens:5000,thinkingLevel:"medium",requestId:typeof requestId==="string"?requestId.slice(0,120):null});
      const parsed=parseJson(extractText(generated));
      if(!parsed) fail("Main AI returned malformed resource discovery JSON.","RESOURCE_DISCOVERY_MALFORMED",502);
      const result=normalize(parsed);
      await report(100,"Resource ecosystem discovery completed");
      return result;
    }
  });
}
