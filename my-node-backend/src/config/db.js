import {Sequelize} from "sequelize";
import {env} from "./env.js";
const common={logging:false,define:{underscored:true,timestamps:true},pool:{max:5,min:0,acquire:30000,idle:10000}};
const dialectOptions={};
if(env.DB_SSL&&env.DB_DIALECT==="postgres") dialectOptions.ssl={require:true,rejectUnauthorized:false};
if(env.DB_SSL&&["mysql","mariadb"].includes(env.DB_DIALECT)) dialectOptions.ssl={rejectUnauthorized:false};
if(env.DB_SSL&&env.DB_DIALECT==="mssql") dialectOptions.options={encrypt:true,trustServerCertificate:false};
export const sequelize=env.DB_DIALECT==="sqlite"
 ? new Sequelize({dialect:"sqlite",storage:env.DB_STORAGE,...common})
 : new Sequelize(env.DB_NAME,env.DB_USER,env.DB_PASS,{dialect:env.DB_DIALECT,host:env.DB_HOST,...(env.DB_PORT?{port:env.DB_PORT}:{}),dialectOptions,...common});
export const connectDB=()=>sequelize.authenticate();
export const disconnectDB=()=>sequelize.close();