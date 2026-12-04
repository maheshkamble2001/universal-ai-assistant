import {DataTypes,Sequelize} from "sequelize";
const registry=new WeakMap();
export function registerAuthModels(sequelize){
 if(!(sequelize instanceof Sequelize))throw new TypeError("A Sequelize connection is required.");
 const existing=registry.get(sequelize);if(existing)return existing;
 const existingUser=sequelize.models.User,existingSession=sequelize.models.AuthSession;
 if(existingUser||existingSession){
  if(!existingUser||!existingSession)throw new Error("Identity models are partially registered on this Sequelize connection.");
  const models=Object.freeze({User:existingUser,AuthSession:existingSession});registry.set(sequelize,models);return models;
 }
 const User=sequelize.define("User",{id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},full_name:{type:DataTypes.TEXT,allowNull:false},email:{type:DataTypes.TEXT,allowNull:false,unique:true},password_hash:{type:DataTypes.TEXT,allowNull:false},role_id:{type:DataTypes.INTEGER,allowNull:false},is_master_admin:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0},is_active:{type:DataTypes.INTEGER,allowNull:false,defaultValue:1},created_at:{type:DataTypes.TEXT,allowNull:false},updated_at:{type:DataTypes.TEXT,allowNull:false}},{tableName:"users",timestamps:false,freezeTableName:true});
 const AuthSession=sequelize.define("AuthSession",{id:{type:DataTypes.TEXT,primaryKey:true,allowNull:false},user_id:{type:DataTypes.INTEGER,allowNull:false},is_active:{type:DataTypes.INTEGER,allowNull:false,defaultValue:1},created_at:{type:DataTypes.TEXT,allowNull:false},expires_at:{type:DataTypes.TEXT,allowNull:false},revoked_at:{type:DataTypes.TEXT,allowNull:true}},{tableName:"auth_sessions",timestamps:false,freezeTableName:true});
 const models=Object.freeze({User,AuthSession});registry.set(sequelize,models);return models;
}
