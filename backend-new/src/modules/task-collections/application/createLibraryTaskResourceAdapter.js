function fail(message, code = "LIBRARY_RESOURCE_INPUT_INVALID", statusCode = 400) {
  throw Object.assign(new Error(message), { code, statusCode });
}

/**
 * Executes only server-registered library functions. Task configuration selects
 * a registered operation; it can never import a package or execute user code.
 */
export function createLibraryTaskResourceAdapter({ resourceKey, operations = {} } = {}) {
  const key = String(resourceKey || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,119}$/.test(key)) {
    throw new TypeError("A valid library resource key is required.");
  }
  if (!operations || typeof operations !== "object" || Array.isArray(operations)) {
    throw new TypeError("Registered library operations must be an object.");
  }
  const entries = Object.entries(operations);
  if (!entries.length) throw new TypeError("At least one server-registered library operation is required.");
  for (const [name, handler] of entries) {
    if (!/^[A-Z][A-Z0-9_]{0,79}$/.test(name) || typeof handler !== "function") {
      throw new TypeError("Library operations must have uppercase operation names and function handlers.");
    }
  }
  const handlers = new Map(entries);
  return Object.freeze({
    resourceType: "LIBRARY",
    resourceKey: key,
    capabilities: Object.freeze([...handlers.keys()]),
    async execute({ operation, input = {} } = {}) {
      const action = String(operation || "").trim().toUpperCase();
      const handler = handlers.get(action);
      if (!handler) fail("This library operation is not registered by the server.", "LIBRARY_OPERATION_NOT_ALLOWED", 403);
      if (!input || typeof input !== "object" || Array.isArray(input)) fail("Library operation input must be a JSON object.");
      return handler(Object.freeze({ ...input }));
    },
  });
}
