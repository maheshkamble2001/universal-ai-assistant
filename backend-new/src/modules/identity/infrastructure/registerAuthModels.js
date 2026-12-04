import {DataTypes,Sequelize} from "sequelize";
const registry=new WeakMap();
export function registerAuthModels(sequelize){
 if(!(sequelize instanceof Sequelize))throw new TypeError("A Sequelize connection is required.");
 const existing=registry.get(sequelize);if(existing)return existing;
 const User=sequelize.define("AuthUser",{id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},full_name:{type:DataTypes.TEXT,allowNull:false},email:{type:DataTypes.TEXT,allowNull:false,unique:true},password_hash:{type:DataTypes.TEXT,allowNull:false},role_id:{type:DataTypes.INTEGER,allowNull:false},is_master_admin:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0},is_active:{type:DataTypes.INTEGER,allowNull:false,defaultValue:1},created_at:{type:DataTypes.TEXT,allowNull:false},updated_at:{type:DataTypes.TEXT,allowNull:false}},{tableName:"users",timestamps:false,freezeTableName:true});
 const AuthSession=sequelize.define("AuthSessionRuntime",{id:{type:DataTypes.TEXT,primaryKey:true,allowNull:false},user_id:{type:DataTypes.INTEGER,allowNull:false},is_active:{type:DataTypes.INTEGER,allowNull:false,defaultValue:1},created_at:{type:DataTypes.TEXT,allowNull:false},expires_at:{type:DataTypes.TEXT,allowNull:false},revoked_at:{type:DataTypes.TEXT,allowNull:true}},{tableName:"auth_sessions",timestamps:false,freezeTableName:true});
 const models=Object.freeze({User,AuthSession});registry.set(sequelize,models);return models;
}
