const DEFAULTS = Object.freeze({ NODE_ENV: "development", PORT: "5001", HOST: "0.0.0.0", LOG_LEVEL: "info", JSON_BODY_LIMIT: "100kb" });
export function loadConfig(env = process.env) {
 const port=Number(env.PORT ?? DEFAULTS.PORT);
 if(!Number.isInteger(port)||port<1||port>65535) throw new Error("PORT must be an integer between 1 and 65535.");
 return Object.freeze({nodeEnv:env.NODE_ENV||DEFAULTS.NODE_ENV,isProduction:(env.NODE_ENV||DEFAULTS.NODE_ENV)==="production",port,host:env.HOST||DEFAULTS.HOST,logLevel:env.LOG_LEVEL||DEFAULTS.LOG_LEVEL,jsonBodyLimit:env.JSON_BODY_LIMIT||DEFAULTS.JSON_BODY_LIMIT,corsOrigins:Object.freeze(String(env.CORS_ORIGINS||"").split(",").map(v=>v.trim()).filter(Boolean))});
}
