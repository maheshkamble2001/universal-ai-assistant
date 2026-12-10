import {USER_ROLES} from "../../identity/domain/userPolicy.js";
export const ROLE_NAMES=Object.freeze({[USER_ROLES.MASTER_ADMIN]:"MASTER_ADMIN",[USER_ROLES.USER]:"USER"});
export function hasRole(user,...allowedRoles){if(!user)return false;const current=ROLE_NAMES[Number(user.roleId)];if(!current||!allowedRoles.includes(current))return false;if(current==="MASTER_ADMIN"&&user.isMasterAdmin!==true)return false;return true;}
export function requireMasterAdmin(user){return hasRole(user,"MASTER_ADMIN");}
