import { z } from "zod";
const bool = z.preprocess(v => typeof v === "string" ? v.toLowerCase() === "true" : Boolean(v), z.boolean());
const schema = z.object({
 NODE_ENV:z.enum(["development","test","production"]).default("development"),
 PORT:z.coerce.number().int().min(1).max(65535).default(5001),
 CORS_ORIGIN:z.string().default("http://localhost:5173"),
 JWT_SECRET:z.string().min(32,"JWT_SECRET must be at least 32 characters"),
 JWT_EXPIRES_IN:z.string().default("1d"),
 DB_DIALECT:z.enum(["mysql","mariadb","postgres","sqlite","mssql"]).default("sqlite"),
 DB_HOST:z.string().default("127.0.0.1"),
 DB_PORT:z.preprocess(v=>v===""||v===undefined?undefined:v,z.coerce.number().int().positive().optional()),
 DB_NAME:z.string().default("my_node_backend"), DB_USER:z.string().default(""), DB_PASS:z.string().default(""),
 DB_STORAGE:z.string().default("./data/database.sqlite"), DB_SSL:bool.default(false)
});
const result=schema.safeParse(process.env);
if(!result.success){console.error(result.error.flatten().fieldErrors);throw new Error("Invalid environment configuration");}
export const env=Object.freeze(result.data);