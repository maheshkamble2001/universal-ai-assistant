import {validatePublicRegistration,toPublicUser,USER_ROLES} from "../domain/userPolicy.js";
function fail(message,code,statusCode){throw Object.assign(new Error(message),{code,statusCode});}
function normalizeUserId(value){const id=Number(value);if(!Number.isSafeInteger(id)||id<=0)fail("Invalid user ID.","VALIDATION_ERROR",400);return id;}
function normalizeName(value){if(typeof value!=="string")fail("Name must be a string.","VALIDATION_ERROR",400);const name=value.trim();if(name.length<2||name.length>100)fail("Name must be between 2 and 100 characters.","VALIDATION_ERROR",400);return name;}
function isMasterAdmin(user){return Number(user?.role_id)===USER_ROLES.MASTER_ADMIN&&(user?.is_master_admin===true||user?.is_master_admin===1||user?.is_master_admin==="1");}
export function createUserService({repository,passwordHasher}={}){
 if(!repository||typeof repository.findByEmail!=="function"||typeof repository.createPublicUser!=="function")throw new TypeError("A user repository is required.");
 if(typeof passwordHasher!=="function")throw new TypeError("A password hasher is required.");
 return Object.freeze({
  async register(input){
   const clean=validatePublicRegistration(input||{});
   const existing=await repository.findByEmail(clean.email);
   if(existing)fail("An account with this email already exists.","EMAIL_ALREADY_EXISTS",409);
   const passwordHash=await passwordHasher(clean.password);
   try{
    const user=await repository.createPublicUser({name:clean.name,email:clean.email,password_hash:passwordHash,role_id:USER_ROLES.USER,is_master_admin:0});
    return toPublicUser(user.get?user.get({plain:true}):user);
   }catch(error){
    if(error?.name==="SequelizeUniqueConstraintError"||error?.original?.code==="23505"||error?.code==="SQLITE_CONSTRAINT_UNIQUE")fail("An account with this email already exists.","EMAIL_ALREADY_EXISTS",409);
    throw error;
   }
  },
  async getById(id){const user=await repository.findById(normalizeUserId(id));return toPublicUser(user);},
  async list(options){if(typeof repository.list!=="function")throw new Error("User listing is not supported by this repository.");const result=await repository.list(options);return {count:result.count,rows:result.rows.map(toPublicUser)};},
  async updateProfile(id,input={}){
   const userId=normalizeUserId(id),user=await repository.findById(userId);
   if(!user)fail("User not found.","NOT_FOUND",404);
   if(userId===1||isMasterAdmin(user))fail("The Master Admin account is protected.","PROTECTED_USER",403);
   if(Object.hasOwn(input,"email")||Object.hasOwn(input,"roleId")||Object.hasOwn(input,"password"))fail("Email, role and password must be managed through their dedicated flows.","VALIDATION_ERROR",400);
   const name=normalizeName(input.name);
   const updated=await repository.updateProfile(userId,{name});
   if(!updated)fail("User profile changed or is protected. Refresh and try again.","USER_UPDATE_CONFLICT",409);
   return toPublicUser(await repository.findById(userId));
  },
  async setActiveStatus(id,isActive){
   const userId=normalizeUserId(id),user=await repository.findById(userId);
   if(!user)fail("User not found.","NOT_FOUND",404);
   if(userId===1||isMasterAdmin(user))fail("The Master Admin account status cannot be changed.","PROTECTED_USER",403);
   if(typeof isActive!=="boolean")fail("isActive must be a boolean.","VALIDATION_ERROR",400);
   const updated=await repository.setActiveStatus(userId,isActive);
   if(!updated)fail("User status changed or is protected. Refresh and try again.","USER_UPDATE_CONFLICT",409);
   return toPublicUser(await repository.findById(userId));
  }
 });
}
