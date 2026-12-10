import jwt from "jsonwebtoken";
export function createJwtTokenService({secret}={}){
 if(typeof secret!=="string"||secret.length<32)throw new TypeError("JWT_SECRET must contain at least 32 characters.");
 return Object.freeze({
  sign(payload,options){return jwt.sign(payload,secret,{algorithm:"HS256",...options});},
  verify(token){return jwt.verify(token,secret,{algorithms:["HS256"]});}
 });
}
