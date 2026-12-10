import {createHash} from "node:crypto";
import {inspectColumnSchemaSupport} from "./migrationSchemaBuilder.js";
const identifier=value=>typeof value==="string"&&value.length>0&&value.length<=128&&!value.includes("\0");
function issue(message,code,details){throw Object.assign(new Error(message),{code,details});}
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));return value;}
function hash(value){return createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");}
function topologicalOrder(selected,dependencies){
 const selectedSet=new Set(selected),visiting=new Set(),visited=new Set(),ordered=[];
 const visit=name=>{if(visited.has(name))return;if(visiting.has(name))issue("A dependency cycle was found in the selected migration tables.","MIGRATION_DEPENDENCY_CYCLE",{table:name});visiting.add(name);for(const parent of dependencies.get(name)||[])if(selectedSet.has(parent))visit(parent);visiting.delete(name);visited.add(name);ordered.push(name);};
 for(const name of selected)visit(name);return ordered;
}
/**
 * Builds a deterministic, read-only plan. Relationships are descriptive unless
 * the caller explicitly marks a dependency as required; DB foreign keys are never created.
 */
export function createMigrationPlan({source,target,sourceTables,targetTables=[],selectedTables,columnMappings={},relationships=[],dependencies=[],conflictPolicy="FAIL_IF_EXISTS"}={}){
 if(!source?.id||!source?.type||!target?.id||!target?.type)issue("Source and destination database identities are required.","MIGRATION_DATABASE_REQUIRED");
 if(source.id===target.id)issue("Source and destination databases must be different.","MIGRATION_SAME_DATABASE");
 if(target.role==="backup")issue("A backup database cannot be selected as a migration destination.","MIGRATION_TARGET_READ_ONLY");
 if(!Array.isArray(sourceTables)||!Array.isArray(targetTables)||!Array.isArray(selectedTables)||selectedTables.length===0)issue("Select at least one source table.","MIGRATION_TABLE_SELECTION_REQUIRED");
 if(new Set(selectedTables).size!==selectedTables.length||selectedTables.some(name=>!identifier(name)))issue("Selected table names must be unique valid identifiers.","MIGRATION_TABLE_SELECTION_INVALID");
 const sourceByName=new Map(sourceTables.map(table=>[table.name,table]));
 const targetByName=new Map(targetTables.map(table=>[table.name,table]));
 const unknown=selectedTables.filter(name=>!sourceByName.has(name));
 if(unknown.length)issue("Selected source tables were not found.","MIGRATION_SOURCE_TABLE_NOT_FOUND",{tables:unknown});
 if(!["FAIL_IF_EXISTS","SKIP_IDENTICAL","APPEND_NON_CONFLICTING"].includes(conflictPolicy))issue("Unsupported destination conflict policy.","MIGRATION_CONFLICT_POLICY_INVALID");
 const selectedSet=new Set(selectedTables),dependencyMap=new Map();
 for(const dep of dependencies){if(!dep||!identifier(dep.table)||!identifier(dep.dependsOn))issue("Invalid migration dependency.","MIGRATION_DEPENDENCY_INVALID");if(!dependencyMap.has(dep.table))dependencyMap.set(dep.table,new Set());dependencyMap.get(dep.table).add(dep.dependsOn);}
 const missingDependencies=[];for(const dep of dependencies)if(selectedSet.has(dep.table)&&!selectedSet.has(dep.dependsOn))missingDependencies.push({table:dep.table,dependsOn:dep.dependsOn,required:dep.required===true});
 const requiredMissing=missingDependencies.filter(item=>item.required);
 if(requiredMissing.length)issue("One or more required related tables are not selected.","MIGRATION_REQUIRED_DEPENDENCY_MISSING",{dependencies:requiredMissing});
 const orderedTables=topologicalOrder(selectedTables,dependencyMap);
 const relationshipWarnings=relationships.filter(rel=>selectedSet.has(rel.sourceTable)&&!selectedSet.has(rel.targetTable)).map(rel=>({sourceTable:rel.sourceTable,targetTable:rel.targetTable,sourceColumn:rel.sourceColumn,targetColumn:rel.targetColumn,kind:rel.kind||"APPLICATION"}));
 const tables=orderedTables.map(name=>{
  const sourceTable=sourceByName.get(name),targetTable=targetByName.get(name),sourceColumns=Array.isArray(sourceTable.columns)?sourceTable.columns:[],targetColumns=Array.isArray(targetTable?.columns)?targetTable.columns:[];
  const mappings=columnMappings[name]||{};
  const sourcePrimaryKey=sourceTable.primaryKey||[];
  const columns=sourceColumns.map(column=>{const targetName=mappings[column.name]||column.name;const targetColumn=targetColumns.find(item=>item.name===targetName)||null;const isIdentity=column.isIdentity===true||column.isIdentity==="YES"||/^nextval\('/i.test(String(column.defaultValue??"").trim());return {source:column.name,target:targetName,sourceType:column.dataType||column.type||null,targetType:targetColumn?.dataType||targetColumn?.type||null,existsInDestination:Boolean(targetColumn),isPrimaryKey:sourcePrimaryKey.includes(column.name),isIdentity,sourceNullable:column.nullable!==false&&column.nullable!=="NO",sourceDefaultValue:column.defaultValue??null,sourceIsIdentity:isIdentity,sourceCharacterLength:column.characterLength??null,sourceNumericPrecision:column.numericPrecision??null,sourceNumericScale:column.numericScale??null,nullable:targetColumn?.nullable??null,targetDefaultValue:targetColumn?.defaultValue??null};});
  const missing=columns.filter(column=>!column.existsInDestination).map(column=>column.target);
  const mappedTargetNames=new Set(columns.map(column=>column.target));
  const targetOnlyRequiredColumns=targetColumns.filter(column=>!mappedTargetNames.has(column.name)&&column.nullable===false&&column.defaultValue==null).map(column=>column.name);
  const schemaWarnings=columns.filter(column=>!targetTable||!column.existsInDestination).flatMap(column=>inspectColumnSchemaSupport(column).map(warning=>({...warning,table:name})));
  const sourceIndexes=Array.isArray(sourceTable.indexes)?sourceTable.indexes.map(index=>({name:index.name||null,unique:index.unique===true,columns:Array.isArray(index.columns)?index.columns:[],where:index.where||null})): [];
  const sourceForeignKeys=Array.isArray(sourceTable.foreignKeys)?sourceTable.foreignKeys.map(foreignKey=>({id:foreignKey.id,sequence:foreignKey.sequence,from:foreignKey.from,table:foreignKey.table,to:foreignKey.to,onUpdate:foreignKey.onUpdate||"NO ACTION",onDelete:foreignKey.onDelete||"NO ACTION"})): [];
  const recreatableIndexes=sourceIndexes.filter(index=>!index.where&&index.columns.length>0&&index.columns.every(column=>sourceColumns.some(sourceColumn=>sourceColumn.name===column)));
  const indexWarnings=sourceIndexes.flatMap(index=>[
   ...(index.where?[{code:"MIGRATION_PARTIAL_INDEX_NOT_RECREATED",severity:"WARNING",index:index.name,where:index.where}]:[]),
   ...(index.columns.length===0?[{code:"MIGRATION_EXPRESSION_INDEX_NOT_RECREATED",severity:"WARNING",index:index.name}]:[]),
   ...(!index.where&&index.columns.length>0&&!recreatableIndexes.includes(index)?[{code:"MIGRATION_INDEX_COLUMN_NOT_MAPPED",severity:"WARNING",index:index.name}]:[])
  ]);
  const foreignKeyWarnings=sourceForeignKeys.map(foreignKey=>({code:"MIGRATION_FOREIGN_KEY_NOT_CREATED",severity:"WARNING",...foreignKey}));
  const sourceUnsupportedFeatures=Array.isArray(sourceTable.unsupportedFeatures)?sourceTable.unsupportedFeatures:[];
  const unsupportedFeatureWarnings=sourceUnsupportedFeatures.map(feature=>({code:"MIGRATION_SOURCE_FEATURE_NOT_RECREATED",severity:"WARNING",feature}));
  const migrationWarnings=[...indexWarnings,...foreignKeyWarnings,...unsupportedFeatureWarnings];
  return {name,action:targetTable?"EXISTS":"CREATE_TABLE",sourceColumnCount:sourceColumns.length,targetColumnCount:targetColumns.length,columns,missingTargetColumns:missing,targetOnlyRequiredColumns,sourcePrimaryKey,destinationExists:Boolean(targetTable),sourceIndexes,recreatableIndexes,sourceForeignKeys,sourceUnsupportedFeatures,indexWarnings,foreignKeyWarnings,unsupportedFeatureWarnings,migrationWarnings,schemaWarnings};
 });
 const summary={totalTables:tables.length,tablesToCreate:tables.filter(table=>table.action==="CREATE_TABLE").length,existingTables:tables.filter(table=>table.action==="EXISTS").length,totalColumns:tables.reduce((sum,table)=>sum+table.columns.length,0),columnsToCreate:tables.filter(table=>table.action==="CREATE_TABLE").reduce((sum,table)=>sum+table.columns.length,0),missingDestinationColumns:tables.filter(table=>table.destinationExists).reduce((sum,table)=>sum+table.missingTargetColumns.length,0),schemaErrors:tables.reduce((sum,table)=>sum+table.schemaWarnings.filter(warning=>warning.severity==="ERROR").length,0),migrationWarnings:tables.reduce((sum,table)=>sum+table.migrationWarnings.length,0),indexesInspected:tables.reduce((sum,table)=>sum+table.sourceIndexes.length,0),foreignKeysInspected:tables.reduce((sum,table)=>sum+table.sourceForeignKeys.length,0),unsupportedFeatures:tables.reduce((sum,table)=>sum+table.sourceUnsupportedFeatures.length,0)};
 const base={source:{id:source.id,type:source.type},target:{id:target.id,type:target.type},conflictPolicy,orderedTables,tables,summary,missingDependencies,relationshipWarnings,foreignKeys:"NOT_CREATED_APPLICATION_RELATIONSHIPS_ONLY"};
 const planHash=hash(base);
 return Object.freeze({...base,planId:planHash.slice(0,24),planHash,createdAt:new Date().toISOString(),requiresDestinationSchemaChanges:tables.some(table=>table.missingTargetColumns.length>0||table.action==="CREATE_TABLE"),status:"PREVIEW"});
}
