import {registerApplicationModels} from "./registerApplicationModels.js";
const REQUIRED_CONNECTIONS=Object.freeze(["neon","prisma","supabase"]);
/**
 * Registers Sequelize models only after all owning DB connections are healthy.
 * Does not create tables, sync schemas, or change existing data.
 */
export function createApplicationModelRegistry({databaseRuntime,registerModels=registerApplicationModels}={}){
 if(!databaseRuntime||typeof databaseRuntime.statuses!=="function"||typeof databaseRuntime.getSequelize!=="function")throw new TypeError("A database runtime with statuses() and getSequelize() is required.");
 let models=null;
 return Object.freeze({
  initialize(){
   if(models)return {status:"REGISTERED",models};
   const states=new Map(databaseRuntime.statuses().map(item=>[item.id,item.status]));
   const unavailable=REQUIRED_CONNECTIONS.filter(id=>states.get(id)!=="CONNECTED");
   if(unavailable.length)return {status:"WAITING_FOR_DATABASES",unavailable};
   const connections=Object.fromEntries(REQUIRED_CONNECTIONS.map(id=>[id,databaseRuntime.getSequelize(id)]));
   models=registerModels(connections);
   return {status:"REGISTERED",models};
  },
  getModels(){return models;},
  getStatus(){return models?"REGISTERED":"WAITING_FOR_DATABASES";}
 });
}
export {REQUIRED_CONNECTIONS};
