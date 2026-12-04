export function createSequelizeAuthSessionRepository({AuthSession}={}){
 if(!AuthSession||typeof AuthSession.create!=="function"||typeof AuthSession.update!=="function")throw new TypeError("A registered Sequelize AuthSession model is required.");
 return Object.freeze({
  async create(values){return AuthSession.create(values);},
  async revoke(id,revokedAt){await AuthSession.update({is_active:0,revoked_at:revokedAt},{where:{id,is_active:1}});}
 });
}
