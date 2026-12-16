const RESOURCE_TYPES = new Set(["AI_FUNCTIONALITY","TOOL","API","LIBRARY","KNOWLEDGE_SOURCE","ENVIRONMENT","INFRASTRUCTURE"]);
function fail(message, code, statusCode=400){throw Object.assign(new Error(message),{code,statusCode});}
function id(value){const n=Number(value);if(!Number.isSafeInteger(n)||n<1)fail("A valid resource id is required.","INVALID_ID");return n;}
function textValue(value,label,max=180){const v=String(value??"").trim();if(!v||v.length>max)fail(label+" is required and must be at most "+max+" characters.","INVALID_RESOURCE_INPUT");return v;}
function jsonValue(value,fallback){if(value===undefined||value===null)return fallback;if(typeof value!=="object")fail("JSON fields must be objects or arrays.","INVALID_RESOURCE_JSON");return value;}
function plain(row){return row?.toJSON?row.toJSON():row;}
export function createTaskResourceCatalogService({TaskResource}={}){
 if(!TaskResource)throw new TypeError("TaskResource model is required.");
 return Object.freeze({
  async list({ownerUserId,resourceType,status="ACTIVE",search=""}={}){
   const where={owner_user_id:id(ownerUserId),archived_at:null};
   if(resourceType){const type=String(resourceType).toUpperCase();if(!RESOURCE_TYPES.has(type))fail("Unsupported resource type.","RESOURCE_TYPE_UNSUPPORTED");where.resource_type=type;}
   if(status!=="ALL")where.status=status;
   const rows=await TaskResource.findAll({where,order:[["resource_type","ASC"],["display_name","ASC"]]});
   const q=String(search||"").trim().toLowerCase();
   return rows.map(plain).filter(x=>!q||[x.display_name,x.resource_key,x.description].some(v=>String(v||"").toLowerCase().includes(q)));
  },
  async create({ownerUserId,input={}}={}){
   const owner=id(ownerUserId),type=textValue(input.resourceType,"resourceType",40).toUpperCase();
   if(!RESOURCE_TYPES.has(type))fail("Unsupported resource type.","RESOURCE_TYPE_UNSUPPORTED");
   const key=textValue(input.resourceKey,"resourceKey",240),name=textValue(input.displayName||key,"displayName",240),now=new Date().toISOString();
   const duplicate=await TaskResource.findOne({where:{owner_user_id:owner,resource_type:type,resource_key:key,archived_at:null}});
   if(duplicate)fail("A resource with this key already exists in this category.","RESOURCE_ALREADY_EXISTS",409);
   return plain(await TaskResource.create({owner_user_id:owner,resource_type:type,resource_key:key,display_name:name,description:String(input.description||"").slice(0,4000),capabilities_json:jsonValue(input.capabilities,[]),configuration_json:jsonValue(input.configuration,{}),status:"ACTIVE",created_at:now,updated_at:now,archived_at:null}));
  },
  async update({ownerUserId,resourceId,input={}}={}){
   const owner=id(ownerUserId),row=await TaskResource.findOne({where:{id:id(resourceId),owner_user_id:owner,archived_at:null}});
   if(!row)fail("Resource was not found.","RESOURCE_NOT_FOUND",404);
   const patch={updated_at:new Date().toISOString()};
   if(input.displayName!==undefined)patch.display_name=textValue(input.displayName,"displayName",240);
   if(input.description!==undefined)patch.description=String(input.description||"").slice(0,4000);
   if(input.capabilities!==undefined)patch.capabilities_json=jsonValue(input.capabilities,[]);
   if(input.configuration!==undefined)patch.configuration_json=jsonValue(input.configuration,{});
   if(input.status!==undefined){if(!["ACTIVE","DISABLED"].includes(input.status))fail("Invalid resource status.","INVALID_RESOURCE_STATUS");patch.status=input.status;}
   await row.update(patch);return plain(row);
  },
  async archive({ownerUserId,resourceId}={}){
   const owner=id(ownerUserId),row=await TaskResource.findOne({where:{id:id(resourceId),owner_user_id:owner,archived_at:null}});
   if(!row)fail("Resource was not found.","RESOURCE_NOT_FOUND",404);
   const now=new Date().toISOString();await row.update({status:"ARCHIVED",archived_at:now,updated_at:now});return plain(row);
  }
 });
}
