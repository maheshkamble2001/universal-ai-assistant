export const USER_ROLES=Object.freeze({MASTER_ADMIN:1,USER:2});
export function normalizeEmail(value){if(typeof value!=="string")throw new TypeError("Email must be a string.");return value.trim().toLowerCase();}
export function validatePublicRegistration({name,email,password}) {
 const cleanName=typeof name==="string"?name.trim():"";
 const cleanEmail=normalizeEmail(email);
 if(cleanName.length<2||cleanName.length>100)throw Object.assign(new Error("Name must be between 2 and 100 characters."),{code:"VALIDATION_ERROR",statusCode:400});
 if(cleanEmail.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))throw Object.assign(new Error("Please provide a valid email address."),{code:"VALIDATION_ERROR",statusCode:400});
 if(typeof password!=="string"||password.length<12||Buffer.byteLength(password,"utf8")>72)throw Object.assign(new Error("Password must be at least 12 characters and no more than 72 UTF-8 bytes."),{code:"VALIDATION_ERROR",statusCode:400});
 return Object.freeze({name:cleanName,email:cleanEmail,password});
}
export function toPublicUser(user){if(!user)return null;return {id:user.id,name:user.full_name,email:user.email,roleId:user.role_id,isMasterAdmin:user.is_master_admin===1,isActive:user.is_active===1,createdAt:user.created_at};}
export function assertMasterAdmin(user){if(!user||Number(user.role_id)!==USER_ROLES.MASTER_ADMIN||user.is_master_admin!==1)throw Object.assign(new Error("Master Admin privileges are required."),{code:"FORBIDDEN",statusCode:403});return true;}
