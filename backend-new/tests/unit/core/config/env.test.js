import test from "node:test";import assert from "node:assert/strict";import {loadConfig} from "../../../../src/core/config/env.js";
const validKey="a".repeat(64);
test("loads defaults and CORS",()=>{const c=loadConfig({CORS_ORIGINS:"https://a.test, http://localhost:5173"});assert.equal(c.port,5001);assert.deepEqual(c.corsOrigins,["https://a.test","http://localhost:5173"]);assert.equal(c.encryptionEnabled,false);assert.equal(c.encryptionContext,"universal-ai-assistant:transport:v1");});
test("reads encryption toggles and validates backend master key",()=>{const c=loadConfig({ENCRYPTION_ENABLED:"true",REDIS_URL:"redis://localhost:6379",ENCRYPTION_KEY:validKey,VITE_ENCRYPTION_KEY:"test:context"});assert.equal(c.encryptionEnabled,true);assert.equal(c.encryptionKey.length,32);assert.equal(c.encryptionContext,"test:context");});
test("rejects encryption without Redis or backend master key",()=>{assert.throws(()=>loadConfig({ENCRYPTION_ENABLED:"true",ENCRYPTION_KEY:validKey}),/REDIS_URL/);assert.throws(()=>loadConfig({ENCRYPTION_ENABLED:"true",REDIS_URL:"redis://localhost"}),/ENCRYPTION_KEY/);});
test("rejects malformed master key, booleans and production test API",()=>{assert.throws(()=>loadConfig({ENCRYPTION_KEY:"short"}),/64 hex characters/);assert.throws(()=>loadConfig({ENCRYPTION_ENABLED:"yes"}),/ENCRYPTION_ENABLED/);assert.throws(()=>loadConfig({ENCRYPTION_TEST_API_ENABLED:"true",NODE_ENV:"production"}),/production/);});
test("rejects invalid port",()=>assert.throws(()=>loadConfig({PORT:"70000"}),/PORT must be/));

test("configures provider health check interval with a safe default",()=>{const c=loadConfig({});assert.equal(c.providerHealthCheckIntervalMs,900000);});
test("accepts provider health intervals from one minute to one day",()=>{assert.equal(loadConfig({PROVIDER_HEALTH_CHECK_INTERVAL_MS:"60000"}).providerHealthCheckIntervalMs,60000);assert.equal(loadConfig({PROVIDER_HEALTH_CHECK_INTERVAL_MS:"86400000"}).providerHealthCheckIntervalMs,86400000);});
test("rejects unsafe provider health check intervals",()=>{assert.throws(()=>loadConfig({PROVIDER_HEALTH_CHECK_INTERVAL_MS:"59999"}),/PROVIDER_HEALTH_CHECK_INTERVAL_MS/);assert.throws(()=>loadConfig({PROVIDER_HEALTH_CHECK_INTERVAL_MS:"86400001"}),/PROVIDER_HEALTH_CHECK_INTERVAL_MS/);assert.throws(()=>loadConfig({PROVIDER_HEALTH_CHECK_INTERVAL_MS:"abc"}),/PROVIDER_HEALTH_CHECK_INTERVAL_MS/);});

test("Chat AI dynamic model selection is isolated behind an explicit false-by-default flag",()=>{assert.equal(loadConfig({}).chatAIDynamicModelSelection,false);assert.equal(loadConfig({CHAT_AI_DYNAMIC_MODEL_SELECTION:"true"}).chatAIDynamicModelSelection,true);assert.throws(()=>loadConfig({CHAT_AI_DYNAMIC_MODEL_SELECTION:"enabled"}),/CHAT_AI_DYNAMIC_MODEL_SELECTION/);});

test("loads server, NAS, Supabase Storage and S3 provider settings without exposing defaults",()=>{
 const c=loadConfig({
  SERVER_STORAGE_ROOT:"/srv/uaa",NAS_STORAGE_ROOT:"/mnt/nas/uaa",STORAGE_DEFAULT_PROVIDER:"server-filesystem",
  SUPABASE_STORAGE_URL:"https://project.supabase.co",SUPABASE_STORAGE_BUCKET:"user-files",SUPABASE_SERVICE_ROLE_KEY:"server-only",
  S3_ENDPOINT:"https://s3.example.test",S3_REGION:"auto",S3_BUCKET:"uaa-files",S3_ACCESS_KEY_ID:"access",S3_SECRET_ACCESS_KEY:"secret",S3_FORCE_PATH_STYLE:"true"
 });
 assert.equal(c.serverStorageRoot,"/srv/uaa");assert.equal(c.nasStorageRoot,"/mnt/nas/uaa");
 assert.equal(c.storageDefaultProviderId,"server-filesystem");assert.equal(c.supabaseStorageBucket,"user-files");
 assert.equal(c.supabaseServiceRoleKey,"server-only");assert.equal(c.s3Bucket,"uaa-files");assert.equal(c.s3ForcePathStyle,true);
});
test("rejects insecure Supabase Storage URLs and invalid provider defaults",()=>{
 assert.throws(()=>loadConfig({SUPABASE_STORAGE_URL:"http://project.supabase.co"}),/HTTPS/);
 assert.throws(()=>loadConfig({STORAGE_DEFAULT_PROVIDER:"../filesystem"}),/STORAGE_DEFAULT_PROVIDER/);
 assert.throws(()=>loadConfig({S3_FORCE_PATH_STYLE:"yes"}),/S3_FORCE_PATH_STYLE/);
});

test("requires Redis in production even when transport encryption is disabled",()=>{
 assert.throws(()=>loadConfig({NODE_ENV:"production"}),/REDIS_URL is required in production/);
 const c=loadConfig({NODE_ENV:"production",REDIS_URL:"redis://localhost:6379"});
 assert.equal(c.isProduction,true);
 assert.equal(c.redisUrl,"redis://localhost:6379");
});

test("uses the legacy encryption key as the provider key until a dedicated key is configured",()=>{const legacy="a".repeat(64);const c=loadConfig({ENCRYPTION_KEY:legacy});assert.equal(c.providerCredentialKeyring.active.id,"legacy");assert.equal(c.providerCredentialKeyring.active.key.toString("hex"),legacy);assert.deepEqual(c.providerCredentialKeyring.previous,[]);});
test("uses a dedicated provider key and retains the legacy key for decrypting existing credentials",()=>{const legacy="a".repeat(64);const active="b".repeat(64);const c=loadConfig({ENCRYPTION_KEY:legacy,PROVIDER_CREDENTIAL_ENCRYPTION_KEY:active,PROVIDER_CREDENTIAL_ENCRYPTION_KEY_ID:"provider-2026"});assert.equal(c.providerCredentialKeyring.active.id,"provider-2026");assert.equal(c.providerCredentialKeyring.active.key.toString("hex"),active);assert.equal(c.providerCredentialKeyring.previous[0].id,"legacy");assert.equal(c.providerCredentialKeyring.previous[0].key.toString("hex"),legacy);});
test("supports explicit previous provider credential keys",()=>{const active="b".repeat(64);const previous="c".repeat(64);const c=loadConfig({PROVIDER_CREDENTIAL_ENCRYPTION_KEY:active,PROVIDER_CREDENTIAL_ENCRYPTION_KEY_ID:"active-1",PROVIDER_CREDENTIAL_ENCRYPTION_PREVIOUS_KEYS:JSON.stringify([{id:"old-1",key:previous}])});assert.equal(c.providerCredentialKeyring.previous[0].id,"old-1");assert.equal(c.providerCredentialKeyring.previous[0].key.toString("hex"),previous);});
test("rejects malformed provider credential keyring configuration",()=>{assert.throws(()=>loadConfig({PROVIDER_CREDENTIAL_ENCRYPTION_KEY:"bad"}),/PROVIDER_CREDENTIAL_ENCRYPTION_KEY/);assert.throws(()=>loadConfig({PROVIDER_CREDENTIAL_ENCRYPTION_KEY:"b".repeat(64),PROVIDER_CREDENTIAL_ENCRYPTION_KEY_ID:"bad id"}),/KEY_ID/);assert.throws(()=>loadConfig({PROVIDER_CREDENTIAL_ENCRYPTION_KEY:"b".repeat(64),PROVIDER_CREDENTIAL_ENCRYPTION_PREVIOUS_KEYS:"{}"}),/JSON array/);});


test("loads optional GitHub App settings and keeps them disabled by default",()=>{
 const defaults=loadConfig({});assert.equal(defaults.githubAppId,null);assert.equal(defaults.githubPrivateKeyPath,null);
 const configured=loadConfig({GITHUB_APP_ID:"123456",GITHUB_PRIVATE_KEY_PATH:"D:/aistore/secrets/github-private-key.pem"});
 assert.equal(configured.githubAppId,"123456");assert.equal(configured.githubPrivateKeyPath,"D:/aistore/secrets/github-private-key.pem");
});
test("requires both GitHub App settings and validates their format",()=>{
 assert.throws(()=>loadConfig({GITHUB_APP_ID:"123"}),/configured together/);
 assert.throws(()=>loadConfig({GITHUB_PRIVATE_KEY_PATH:"D:/key.pem"}),/configured together/);
 assert.throws(()=>loadConfig({GITHUB_APP_ID:"bad",GITHUB_PRIVATE_KEY_PATH:"D:/key.pem"}),/only digits/);
 assert.throws(()=>loadConfig({GITHUB_APP_ID:"123",GITHUB_PRIVATE_KEY_PATH:"D:/key\\n.pem"}),/invalid characters/);
});
