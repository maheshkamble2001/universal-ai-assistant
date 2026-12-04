export function createSequelizePermissionRepository({Role,Permission}={}){
 if(!Role||!Permission||typeof Role.findOne!=="function"||typeof Permission.findAll!=="function")throw new TypeError("Registered Role and Permission models are required.");
 return Object.freeze({
  async hasPermission(roleId,permissionName){const role=await Role.findOne({attributes:["id","name"],where:{id:Number(roleId)},include:[{model:Permission,as:"permissions",attributes:["name"],through:{attributes:[]},where:{name:String(permissionName).trim()},required:true}]});if(!role||!role.permissions?.length)return null;return {role_name:role.name,permission_name:role.permissions[0].name};},
  async listRolePermissions(roleId){const role=await Role.findByPk(Number(roleId),{attributes:["id","name"],include:[{model:Permission,as:"permissions",attributes:["id","name","description"],through:{attributes:[]}}]});return role?{roleId:role.id,roleName:role.name,permissions:(role.permissions||[]).map(p=>p.get?p.get({plain:true}):p)}:null;}
 });
}
