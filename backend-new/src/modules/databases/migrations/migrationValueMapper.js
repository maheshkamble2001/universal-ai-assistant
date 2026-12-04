const TRANSFORMS=new Set(["IDENTITY","STRING","NUMBER","BOOLEAN","JSON","DATE_ISO"]);
function fail(message,code,details){throw Object.assign(new Error(message),{code,details});}
function convert(value,transform,field){
 if(value==null)return value;
 switch(transform){
  case "IDENTITY":return value;
  case "STRING":return String(value);
  case "NUMBER":{const number=Number(value);if(!Number.isFinite(number))fail("A value cannot be converted to a finite number.","MIGRATION_VALUE_CONVERSION_FAILED",{field,transform});return number;}
  case "BOOLEAN":{if(value===true||value===1||value==="1"||String(value).toLowerCase()==="true")return true;if(value===false||value===0||value==="0"||String(value).toLowerCase()==="false")return false;fail("A value cannot be converted to a boolean.","MIGRATION_VALUE_CONVERSION_FAILED",{field,transform});}
  case "JSON":{if(typeof value==="string"){try{return JSON.parse(value);}catch{fail("A string value contains invalid JSON.","MIGRATION_VALUE_CONVERSION_FAILED",{field,transform});}}return value;}
  case "DATE_ISO":{const date=new Date(value);if(Number.isNaN(date.getTime()))fail("A value cannot be converted to a valid ISO date.","MIGRATION_VALUE_CONVERSION_FAILED",{field,transform});return date.toISOString();}
  default:fail("Unsupported migration value transform.","MIGRATION_TRANSFORM_UNSUPPORTED",{field,transform});
 }
}
/** Maps one source row using explicit, allow-listed transforms; never executes user code or SQL. */
export function mapMigrationRow({row,mappings,targetColumns}={}){
 if(!row||typeof row!=="object"||Array.isArray(row))fail("A source row object is required.","MIGRATION_ROW_INVALID");
 if(!Array.isArray(mappings)||!Array.isArray(targetColumns))fail("Column mappings and target columns are required.","MIGRATION_MAPPING_REQUIRED");
 const targets=new Map(targetColumns.map(column=>[column.name,column])),result={};
 for(const mapping of mappings){
  if(!mapping||typeof mapping.source!=="string"||typeof mapping.target!=="string"||!TRANSFORMS.has(mapping.transform||"IDENTITY"))fail("Invalid migration column mapping.","MIGRATION_MAPPING_INVALID");
  const target=targets.get(mapping.target);if(!target)fail("A mapped destination column does not exist.","MIGRATION_TARGET_COLUMN_NOT_FOUND",{column:mapping.target});
  if(Object.hasOwn(result,mapping.target))fail("Multiple source columns map to the same destination column.","MIGRATION_MAPPING_COLLISION",{column:mapping.target});
  const hasSource=Object.hasOwn(row,mapping.source),value=hasSource?row[mapping.source]:mapping.defaultValue;
  if(!hasSource&&!Object.hasOwn(mapping,"defaultValue")){if(target.nullable===false)fail("A required destination column has no source mapping or default.","MIGRATION_REQUIRED_COLUMN_MISSING",{column:mapping.target});continue;}
  const converted=hasSource?convert(value,mapping.transform||"IDENTITY",mapping.source):mapping.defaultValue;
  if(converted==null&&target.nullable===false)fail("A required destination column cannot receive null.","MIGRATION_NULL_NOT_ALLOWED",{column:mapping.target});
  result[mapping.target]=converted;
 }
 for(const column of targetColumns)if(!Object.hasOwn(result,column.name)&&column.nullable===false&&!Object.hasOwn(column,"defaultValue"))fail("A required destination column is unmapped.","MIGRATION_REQUIRED_COLUMN_MISSING",{column:column.name});
 return result;
}
export const SUPPORTED_MIGRATION_TRANSFORMS=Object.freeze([...TRANSFORMS]);
