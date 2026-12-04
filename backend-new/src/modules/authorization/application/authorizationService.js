import {hasRole} from "../domain/rolePolicy.js";
export function createAuthorizationService({permissionRepository}={}){
 if(!permissionRepository||typeof permissionRepository.hasPermission!=="function")throw new TypeError("A permission repository is required.");
 return Object.freeze({
  hasRole(user,...roles){return hasRole(user,...roles);},
  async hasPermission(user,permissionName){if(!user||!Number.isSafeInteger(Number(user.roleId))||typeof permissionName!=="string"||!permissionName.trim())return false;const result=await permissionRepository.hasPermission(user.roleId,permissionName.trim());if(!result)return false;if(result.role_name==="MASTER_ADMIN"&&user.isMasterAdmin!==true)return false;return true;},
  async listRolePermissions(actor,roleId){if(!hasRole(actor,"MASTER_ADMIN"))throw Object.assign(new Error("Master Admin privileges are required."),{code:"FORBIDDEN",statusCode:403});if(typeof permissionRepository.listRolePermissions!=="function")throw new Error("Role permission listing is not supported.");return permissionRepository.listRolePermissions(roleId);}
 });
}
