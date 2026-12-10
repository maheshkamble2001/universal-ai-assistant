import test from "node:test";
import assert from "node:assert/strict";
import {buildSequelizeTableDefinition,mapSqliteType,normalizeSqliteDefault} from "../../../../src/modules/databases/migrations/migrationSchemaBuilder.js";

const table={name:"users",sourcePrimaryKey:["id"],columns:[
 {source:"id",target:"id",sourceType:"integer",sourceNullable:false,sourceDefaultValue:"nextval('users_id_seq'::regclass)"},
 {source:"email",target:"email",sourceType:"character varying",sourceCharacterLength:180,sourceNullable:false,sourceDefaultValue:null},
 {source:"active",target:"active",sourceType:"boolean",sourceNullable:false,sourceDefaultValue:"true"},
 {source:"created_at",target:"created_at",sourceType:"timestamp with time zone",sourceNullable:false,sourceDefaultValue:"CURRENT_TIMESTAMP"}
]};

test("builds supported PostgreSQL columns with primary key, identity, lengths and defaults",()=>{
 const definition=buildSequelizeTableDefinition({table});
 assert.equal(definition.id.primaryKey,true);
 assert.equal(definition.id.autoIncrement,true);
 assert.equal(definition.email.allowNull,false);
 assert.equal(definition.email.type.options.length,180);
 assert.equal(definition.active.defaultValue,true);
 assert.ok(definition.created_at.defaultValue);
});

test("supports identity metadata when PostgreSQL reports no column default",()=>{
 const definition=buildSequelizeTableDefinition({table:{name:"users",sourcePrimaryKey:["id"],columns:[{source:"id",target:"id",sourceType:"integer",sourceNullable:false,sourceIsIdentity:"YES",sourceDefaultValue:null}]}});
 assert.equal(definition.id.autoIncrement,true);
});

test("rejects unsupported PostgreSQL types instead of guessing",()=>{
 assert.throws(()=>buildSequelizeTableDefinition({table:{name:"records",sourcePrimaryKey:["id"],columns:[{source:"id",target:"id",sourceType:"USER-DEFINED",sourceNullable:false}]}}),{code:"MIGRATION_COLUMN_TYPE_UNSUPPORTED"});
});

test("rejects unsafe default expressions",()=>{
 assert.throws(()=>buildSequelizeTableDefinition({table:{name:"records",sourcePrimaryKey:["id"],columns:[{source:"id",target:"id",sourceType:"integer",sourceNullable:false,sourceDefaultValue:"random_sql()"}]}}),{code:"MIGRATION_DEFAULT_UNSUPPORTED"});
});

test("requires a mapped primary key",()=>{
 assert.throws(()=>buildSequelizeTableDefinition({table:{name:"records",sourcePrimaryKey:["id"],columns:[{source:"name",target:"name",sourceType:"text",sourceNullable:false}]}}),{code:"MIGRATION_PRIMARY_KEY_MAPPING_MISSING"});
});

test("maps SQLite declared affinities to explicit PostgreSQL-compatible types",()=>{
 assert.equal(mapSqliteType("INTEGER"),"BIGINT");
 assert.equal(mapSqliteType("VARCHAR(120)"),"TEXT");
 assert.equal(mapSqliteType("BOOLEAN"),"BOOLEAN");
 assert.equal(mapSqliteType("DATETIME"),"TEXT");
 assert.equal(mapSqliteType("BLOB"),"BYTEA");
 assert.equal(mapSqliteType("REAL"),"DOUBLE PRECISION");
 assert.equal(mapSqliteType("NUMERIC(10,2)"),"NUMERIC");
});

test("normalizes safe SQLite defaults without guessing date representations",()=>{
 assert.equal(normalizeSqliteDefault("BOOLEAN","(1)"),"true");
 assert.equal(normalizeSqliteDefault("BOOLEAN","(0)"),"false");
 assert.equal(normalizeSqliteDefault("INTEGER","((42))"),"42");
 assert.equal(normalizeSqliteDefault("TEXT","('hello')"),"'hello'");
 assert.equal(normalizeSqliteDefault("DATETIME","CURRENT_TIMESTAMP"),"CURRENT_TIMESTAMP");
 assert.equal(normalizeSqliteDefault("TEXT",null),null);
});
