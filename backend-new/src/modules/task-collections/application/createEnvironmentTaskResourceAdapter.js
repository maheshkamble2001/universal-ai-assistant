const DEFAULT_ALLOWED_VARIABLES = Object.freeze([
  "NODE_ENV",
  "APP_ENV",
  "PORT",
  "TZ",
]);

function fail(message, code = "ENVIRONMENT_INPUT_INVALID") {
  throw Object.assign(new Error(message), { code });
}

/**
 * Read-only environment inspection. Variable values are never returned.
 * The caller may narrow the exposed variable names with an explicit allowlist.
 */
export function createEnvironmentTaskResourceAdapter({
  env = process.env,
  allowedVariables = DEFAULT_ALLOWED_VARIABLES,
} = {}) {
  if (!env || typeof env !== "object" || !Array.isArray(allowedVariables)) {
    throw new TypeError("Environment and an allowed variable-name list are required.");
  }
  const allowlist = new Set(allowedVariables.map((name) => String(name).trim()).filter((name) => /^[A-Z][A-Z0-9_]{0,99}$/.test(name)));
  return Object.freeze({
    resourceType: "ENVIRONMENT",
    resourceKey: "node-runtime",
    capabilities: Object.freeze(["GET_RUNTIME_INFO", "CHECK_ENVIRONMENT_VARIABLES"]),
    async execute({ operation, input = {} } = {}) {
      const action = String(operation || "").trim().toUpperCase();
      if (action === "GET_RUNTIME_INFO") {
        return {
          runtime: "node",
          nodeVersion: process.version,
          platform: process.platform,
          architecture: process.arch,
          environmentConfigured: allowlist.has("NODE_ENV") && typeof env.NODE_ENV === "string" && env.NODE_ENV.length > 0,
        };
      }
      if (action === "CHECK_ENVIRONMENT_VARIABLES") {
        if (!Array.isArray(input.names) || input.names.length < 1 || input.names.length > 30) {
          fail("names must contain between 1 and 30 environment variable names.");
        }
        const names = [...new Set(input.names.map((name) => String(name).trim()))];
        if (names.some((name) => !/^[A-Z][A-Z0-9_]{0,99}$/.test(name) || !allowlist.has(name))) {
          fail("One or more variable names are not in the server allowlist.", "ENVIRONMENT_VARIABLE_NOT_ALLOWED");
        }
        return {
          variables: names.map((name) => ({
            name,
            configured: typeof env[name] === "string" && env[name].length > 0,
          })),
        };
      }
      fail("This Environment operation is not supported.", "ENVIRONMENT_OPERATION_NOT_ALLOWED");
    },
  });
}
