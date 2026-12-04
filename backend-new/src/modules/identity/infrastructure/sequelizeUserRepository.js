import {normalizeEmail,USER_ROLES} from "../domain/userPolicy.js";
export function createSequelizeUserRepository({User}={}){
 if(!User||typeof User.findOne!=="function"||typeof User.create!=="function"||typeof User.findByPk!=="function")throw new TypeError("A registered Sequelize User model is required.");
 return Object.freeze({
  async findByEmail(email,{includePassword=false}={}){const attributes=["id","full_name","email","role_id","is_master_admin","is_active","created_at","updated_at"];if(includePassword)attributes.push("password_hash");return User.findOne({where:{email:normalizeEmail(email)},attributes,raw:true});},
  async findById(id){return User.findByPk(id,{attributes:["id","full_name","email","role_id","is_master_admin","is_active","created_at","updated_at"],raw:true});},
  async createPublicUser({name,email,passwordHash}){return User.create({full_name:name.trim(),email:normalizeEmail(email),password_hash:passwordHash,role_id:USER_ROLES.USER,is_master_admin:0,is_active:1,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});},
  async list({limit=25,offset=0,search=""}={}){const {Op}=await import("sequelize");const where=search?{[Op.or]:[{full_name:{[Op.iLike]:`%${search}%`}},{email:{[Op.iLike]:`%${search}%`}}]}:{};return User.findAndCountAll({where,attributes:["id","full_name","email","role_id","is_master_admin","is_active","created_at"],limit:Math.min(100,Math.max(1,Number(limit)||25)),offset:Math.max(0,Number(offset)||0),order:[["id","DESC"]],raw:true});}
 });
}
