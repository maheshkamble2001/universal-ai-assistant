import test from "node:test";
import assert from "node:assert/strict";
import { createEnvironmentTaskResourceAdapter } from "../../../../src/modules/task-collections/application/createEnvironmentTaskResourceAdapter.js";

test("returns runtime metadata without exposing environment values", async () => {
  const adapter = createEnvironmentTaskResourceAdapter({
    env: { NODE_ENV: "test", API_SECRET: "do-not-leak" },
    allowedVariables: ["NODE_ENV", "API_SECRET", "MISSING"],
  });
  const result = await adapter.execute({ operation: "GET_RUNTIME_INFO" });
  assert.equal(result.runtime, "node");
  assert.equal(result.environmentConfigured, true);
  assert.equal(JSON.stringify(result).includes('"test"'), false);
  assert.equal(JSON.stringify(result).includes("do-not-leak"), false);
});

test("checks only allowlisted variable presence and never returns values", async () => {
  const adapter = createEnvironmentTaskResourceAdapter({
    env: { NODE_ENV: "test", API_SECRET: "secret-value" },
    allowedVariables: ["NODE_ENV", "API_SECRET"],
  });
  const result = await adapter.execute({ operation: "CHECK_ENVIRONMENT_VARIABLES", input: { names: ["NODE_ENV", "API_SECRET", "MISSING"] } }).catch(error => {
    assert.equal(error.code, "ENVIRONMENT_VARIABLE_NOT_ALLOWED");
    return null;
  });
  assert.equal(result, null);
  const allowed = await adapter.execute({ operation: "CHECK_ENVIRONMENT_VARIABLES", input: { names: ["NODE_ENV"] } });
  assert.deepEqual(allowed, { variables: [{ name: "NODE_ENV", configured: true }] });
  assert.equal(JSON.stringify(allowed).includes("secret-value"), false);
});

test("rejects non-allowlisted names, invalid input and unsupported operations", async () => {
  const adapter = createEnvironmentTaskResourceAdapter({ env: { NODE_ENV: "test" }, allowedVariables: ["NODE_ENV"] });
  await assert.rejects(adapter.execute({ operation: "CHECK_ENVIRONMENT_VARIABLES", input: { names: ["HOME"] } }), error => error.code === "ENVIRONMENT_VARIABLE_NOT_ALLOWED");
  await assert.rejects(adapter.execute({ operation: "CHECK_ENVIRONMENT_VARIABLES", input: { names: [] } }), error => error.code === "ENVIRONMENT_INPUT_INVALID");
  await assert.rejects(adapter.execute({ operation: "RUN_SHELL", input: {} }), error => error.code === "ENVIRONMENT_OPERATION_NOT_ALLOWED");
});
