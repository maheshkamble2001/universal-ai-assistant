import {validatePublicRegistration,toPublicUser,assertMasterAdmin,USER_ROLES} from "../domain/userPolicy.js";
export function createUserService({repository,passwordHasher}={}){
 if(!repository||typeof repository.findByEmail!=="function"||typeof repository.createPublicUser!=="function")throw new TypeError("A user repository is required.");
 if(typeof passwordHasher!=="function")throw new TypeError("A password hasher is required.");
 return Object.freeze({
  async register(input){
   const clean=validatePublicRegistration(input||{});
   const existing=await repository.findByEmail(clean.email);
   if(existing)throw Object.assign(new Error("An account with this email already exists."),{code:"EMAIL_ALREADY_EXISTS",statusCode:409});
   const passwordHash=await passwordHasher(clean.password);
   try{
    const user=await repository.createPublicUser({
     name:clean.name,
     email:clean.email,
     password_hash:passwordHash,
     role_id:USER_ROLES.USER,
     is_master_admin:0
    });
    return toPublicUser(user.get?user.get({plain:true}):user);
   }catch(error){
    if(error?.name==="SequelizeUniqueConstraintError"||error?.original?.code==="23505"||error?.code==="SQLITE_CONSTRAINT_UNIQUE")throw Object.assign(new Error("An account with this email already exists."),{code:"EMAIL_ALREADY_EXISTS",statusCode:409});
    throw error;
   }
  },
  async getById(id){const user=await repository.findById(id);return toPublicUser(user);},
  async list(actor,options){
   assertMasterAdmin({role_id:actor?.roleId,is_master_admin:actor?.isMasterAdmin?1:0});
   if(typeof repository.list!=="function")throw new Error("User listing is not supported by this repository.");
   const result=await repository.list(options);
   return {count:result.count,rows:result.rows.map(toPublicUser)};
  }
 });
}
