import {createMysqlAdapter} from "./mysqlAdapter.js";
import {createMariadbAdapter} from "./mariadbAdapter.js";
import {createPostgresAdapter} from "./postgresAdapter.js";
import {createMssqlAdapter} from "./mssqlAdapter.js";
import {createSqliteAdapter} from "./sqliteAdapter.js";
export function registerDefaultDatabaseAdapters(manager,{sqliteConnection=null,getSqliteConnection=null,closeOwnedSqliteConnection=false}={}){
 if(!manager||typeof manager.registerAdapter!=="function")throw new TypeError("A DatabaseConnectionManager instance is required.");
 const register=(type,factory)=>{if(typeof manager.hasAdapter!=="function"||!manager.hasAdapter(type))manager.registerAdapter(type,factory);};
 register("mysql",createMysqlAdapter);register("mariadb",createMariadbAdapter);register("postgres",createPostgresAdapter);register("mssql",createMssqlAdapter);
 register("sqlite",(config={})=>createSqliteAdapter({connection:config.connection||sqliteConnection,getConnection:config.getConnection||getSqliteConnection,closeOwnedConnection:config.closeOwnedConnection===true||closeOwnedSqliteConnection}));
 return manager;
}
