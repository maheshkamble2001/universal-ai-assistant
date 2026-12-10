import bcrypt from "bcrypt";
export async function verifyPassword(plainText,passwordHash){if(typeof plainText!=="string"||typeof passwordHash!=="string"||!passwordHash)return false;try{return await bcrypt.compare(plainText,passwordHash);}catch{return false;}}
