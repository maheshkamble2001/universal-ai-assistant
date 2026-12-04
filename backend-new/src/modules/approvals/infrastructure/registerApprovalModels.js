import {DataTypes,Sequelize} from "sequelize";
const registry=new WeakMap();
export function registerApprovalModels(sequelize){
 if(!(sequelize instanceof Sequelize))throw new TypeError("A Supabase Sequelize connection is required.");
 const cached=registry.get(sequelize);if(cached)return cached;
 const ApprovalRequest=sequelize.models.ApprovalRequest||sequelize.define("ApprovalRequest",{
  id:{type:DataTypes.TEXT,primaryKey:true,allowNull:false},request_type:{type:DataTypes.TEXT,allowNull:false},requested_by_type:{type:DataTypes.TEXT,allowNull:false},requested_by_id:{type:DataTypes.TEXT,allowNull:false},target_json:{type:DataTypes.TEXT,allowNull:false},action_json:{type:DataTypes.TEXT,allowNull:false},plan_json:{type:DataTypes.TEXT,allowNull:false},plan_version:{type:DataTypes.INTEGER,allowNull:false},plan_hash:{type:DataTypes.TEXT,allowNull:false},risk_level:{type:DataTypes.TEXT,allowNull:false},required_permissions_json:{type:DataTypes.TEXT,allowNull:false},status:{type:DataTypes.TEXT,allowNull:false},created_at:{type:DataTypes.TEXT,allowNull:false},expires_at:{type:DataTypes.TEXT,allowNull:false},decision_json:{type:DataTypes.TEXT,allowNull:true},execution_json:{type:DataTypes.TEXT,allowNull:true},expired_at:{type:DataTypes.TEXT,allowNull:true},invalidated_at:{type:DataTypes.TEXT,allowNull:true},created_record_at:{type:DataTypes.TEXT,allowNull:false}
 },{tableName:"approval_requests",timestamps:false,freezeTableName:true});
 const ApprovalEvent=sequelize.models.ApprovalEvent||sequelize.define("ApprovalEvent",{
  id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},approval_request_id:{type:DataTypes.TEXT,allowNull:false},event_type:{type:DataTypes.TEXT,allowNull:false},actor_type:{type:DataTypes.TEXT,allowNull:false},actor_id:{type:DataTypes.TEXT,allowNull:false},details_json:{type:DataTypes.TEXT,allowNull:false,defaultValue:"{}"},created_at:{type:DataTypes.TEXT,allowNull:false}
 },{tableName:"approval_events",timestamps:false,freezeTableName:true});
 if(!ApprovalRequest.associations.events)ApprovalRequest.hasMany(ApprovalEvent,{foreignKey:"approval_request_id",as:"events",constraints:false});
 if(!ApprovalEvent.associations.request)ApprovalEvent.belongsTo(ApprovalRequest,{foreignKey:"approval_request_id",as:"request",constraints:false});
 const models=Object.freeze({ApprovalRequest,ApprovalEvent});registry.set(sequelize,models);return models;
}