import {DataTypes,literal} from "sequelize";

function fail(message,code,details){throw Object.assign(new Error(message),{code,details});}

/** Map SQLite declared affinities to explicit PostgreSQL-compatible Sequelize types. */
export function mapSqliteType(declared=""){
 const type=String(declared).trim().toUpperCase();
 if(/BOOL/.test(type))return "BOOLEAN";
 if(/INT/.test(type))return "BIGINT";
 if(/CHAR|CLOB|TEXT/.test(type))return "TEXT";
 if(/BLOB/.test(type)||!type)return "BYTEA";
 if(/REAL|FLOA|DOUB/.test(type))return "DOUBLE PRECISION";
 if(/DEC|NUM/.test(type))return "NUMERIC";
 // SQLite date/time declarations have no enforced storage class; preserve their
 // stored representation instead of guessing a PostgreSQL temporal format.
 if(/DATE|TIME/.test(type))return "TEXT";
 return "TEXT";
}
function stripSqliteDefaultParens(value){
 let result=String(value??"").trim();
 while(result.startsWith("(")&&result.endsWith(")")){
  let depth=0,quoted=false,balanced=true;
  for(let index=0;index<result.length;index++){
   const char=result[index];
   if(char==="'"&&(result[index+1]==="'")){index++;continue;}
   if(char==="'")quoted=!quoted;
   if(!quoted&&char==="(")depth++;
   if(!quoted&&char===")")depth--;
   if(depth<0){balanced=false;break;}
   if(depth===0&&index<result.length-1){balanced=false;break;}
  }
  if(!balanced||depth!==0||quoted)break;
  result=result.slice(1,-1).trim();
 }
 return result;
}
export function normalizeSqliteDefault(declaredType,defaultValue){
 if(defaultValue==null)return null;
 const value=stripSqliteDefaultParens(defaultValue);
 if(/BOOL/i.test(String(declaredType||""))&&/^[01]$/.test(value))return value==="1"?"true":"false";
 return value;
}

const INTEGER_TYPES=new Set(["smallint","integer","bigint"]);
const TYPE_BUILDERS=Object.freeze({
 "smallint":()=>DataTypes.SMALLINT,
 "integer":()=>DataTypes.INTEGER,
 "bigint":()=>DataTypes.BIGINT,
 "real":()=>DataTypes.REAL,
 "double precision":()=>DataTypes.DOUBLE,
 "numeric":column=>column.sourceNumericPrecision?DataTypes.DECIMAL(column.sourceNumericPrecision,column.sourceNumericScale??0):DataTypes.DECIMAL,
 "decimal":column=>column.sourceNumericPrecision?DataTypes.DECIMAL(column.sourceNumericPrecision,column.sourceNumericScale??0):DataTypes.DECIMAL,
 "boolean":()=>DataTypes.BOOLEAN,
 "text":()=>DataTypes.TEXT,
 "character varying":column=>column.sourceCharacterLength?DataTypes.STRING(column.sourceCharacterLength):DataTypes.STRING,
 "character":column=>column.sourceCharacterLength?DataTypes.CHAR(column.sourceCharacterLength):DataTypes.CHAR,
 "uuid":()=>DataTypes.UUID,
 "date":()=>DataTypes.DATEONLY,
 "timestamp without time zone":()=>DataTypes.DATE,
 "timestamp with time zone":()=>DataTypes.DATE,
 "time without time zone":()=>DataTypes.TIME,
 "time with time zone":()=>DataTypes.TIME,
 "json":()=>DataTypes.JSON,
 "jsonb":()=>DataTypes.JSONB,
 "bytea":()=>DataTypes.BLOB
});
const AUTO_INCREMENT_DEFAULT=/^nextval\('[^']+'::regclass\)$/i;
function parseDefault(column){
 const raw=column.sourceDefaultValue;
 const value=raw==null?"":String(raw).trim();
 if(column.sourceIsIdentity===true||column.sourceIsIdentity==="YES"||AUTO_INCREMENT_DEFAULT.test(value))return {autoIncrement:true};
 if(value==="")return {};
 if(/^NULL(?:::.*)?$/i.test(value))return {};
 if(/^(?:true|false)(?:::boolean)?$/i.test(value))return {defaultValue:value.replace(/::boolean$/i,"").toLowerCase()==="true"};
 const numeric=value.match(/^(-?\d+(?:\.\d+)?)(?:::[a-zA-Z ]+)?$/);
 if(numeric)return {defaultValue:Number(numeric[1])};
 const string=value.match(/^'((?:[^']|'')*)'(?:::[a-zA-Z ]+)?$/);
 if(string)return {defaultValue:string[1].replaceAll("''","'")};
 if(/^(?:CURRENT_TIMESTAMP|now\(\))(?:\(\d+\))?$/i.test(value))return {defaultValue:DataTypes.NOW};
 if(/^gen_random_uuid\(\)$/i.test(value))return {defaultValue:literal("gen_random_uuid()")};
 fail("The source column has a default expression that cannot be safely reproduced.", "MIGRATION_DEFAULT_UNSUPPORTED",{column:column.source,defaultValue:value});
}

/** Returns non-throwing schema diagnostics for migration preview. */
export function inspectColumnSchemaSupport(column={}){
 const typeName=String(column.sourceType||"").toLowerCase();
 const warnings=[];
 if(!TYPE_BUILDERS[typeName])warnings.push({code:"MIGRATION_COLUMN_TYPE_UNSUPPORTED",severity:"ERROR",column:column.source||null,type:typeName});
 else {
  try{parseDefault(column);}
  catch(error){warnings.push({code:error.code||"MIGRATION_DEFAULT_UNSUPPORTED",severity:"ERROR",column:column.source||null,defaultValue:column.sourceDefaultValue??null});}
  const raw=String(column.sourceDefaultValue??"").trim();
  const identity=column.sourceIsIdentity===true||column.sourceIsIdentity==="YES"||AUTO_INCREMENT_DEFAULT.test(raw);
  if(identity&&!INTEGER_TYPES.has(typeName))warnings.push({code:"MIGRATION_IDENTITY_UNSUPPORTED",severity:"ERROR",column:column.source||null,type:typeName});
 }
 return warnings;
}

/** Builds one inspected source column as a Sequelize attribute. */
export function buildSequelizeColumnDefinition({column,isPrimaryKey=false}={}){
 if(!column||typeof column.target!=="string"||!column.target)fail("A valid destination column mapping is required.","MIGRATION_SCHEMA_COLUMN_INVALID",{column:column?.target});
 const typeName=String(column.sourceType||"").toLowerCase();
 const buildType=TYPE_BUILDERS[typeName];
 if(!buildType)fail("The source column type is not supported for automatic schema creation.","MIGRATION_COLUMN_TYPE_UNSUPPORTED",{column:column.source,type:typeName});
 const defaults=parseDefault(column);
 if(defaults.autoIncrement&&(!INTEGER_TYPES.has(typeName)||!isPrimaryKey))fail("Serial or identity columns must be integer primary keys.","MIGRATION_IDENTITY_UNSUPPORTED",{column:column.source,type:typeName});
 return {type:buildType({...column}),allowNull:column.sourceNullable!==false,primaryKey:isPrimaryKey,...(defaults.autoIncrement?{autoIncrement:true}:{}),...(Object.hasOwn(defaults,"defaultValue")?{defaultValue:defaults.defaultValue}:{})};
}

/** Converts inspected source metadata into a Sequelize createTable definition. */
export function buildSequelizeTableDefinition({table,DataTypes:types=DataTypes}={}){
 if(!table||typeof table.name!=="string"||!Array.isArray(table.columns)||table.columns.length===0)fail("A table with inspected source columns is required.","MIGRATION_SCHEMA_METADATA_REQUIRED");
 if(!Array.isArray(table.sourcePrimaryKey)||table.sourcePrimaryKey.length===0)fail("A primary key is required before a destination table can be created.","MIGRATION_PRIMARY_KEY_REQUIRED",{table:table.name});
 const definition={};
 for(const column of table.columns){
  if(!column||typeof column.target!=="string"||!column.target||Object.hasOwn(definition,column.target))fail("Invalid or duplicate destination column mapping.","MIGRATION_SCHEMA_COLUMN_INVALID",{table:table.name,column:column?.target});
  definition[column.target]=buildSequelizeColumnDefinition({column,isPrimaryKey:table.sourcePrimaryKey.includes(column.source)});
 }
 for(const key of table.sourcePrimaryKey)if(!table.columns.some(column=>column.source===key))fail("A primary-key column is missing from the selected column mappings.","MIGRATION_PRIMARY_KEY_MAPPING_MISSING",{table:table.name,column:key});
 return definition;
}
