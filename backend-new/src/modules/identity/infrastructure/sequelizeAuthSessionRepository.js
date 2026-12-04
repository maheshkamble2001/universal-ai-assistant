export function createSequelizeAuthSessionRepository({AuthSession}={}){
 if(!AuthSession||typeof AuthSession.create!=="function"||typeof AuthSession.update!=="function"||typeof AuthSession.findOne!=="function")throw new TypeError("A registered Sequelize AuthSession model is required.");
 return Object.freeze({
  async create(values){return AuthSession.create(values);},
  async findActive(id,userId){return AuthSession.findOne({where:{id,user_id:userId,is_active:1},attributes:["id","user_id","expires_at"],raw:true});},
  async revoke(id,revokedAt){await AuthSession.update({is_active:0,revoked_at:revokedAt},{where:{id,is_active:1}});}
 });
}
