import test from "node:test";
import assert from "node:assert/strict";
import { createProviderManagementController } from "./createProviderManagementController.js";

function responseRecorder() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("lists Provider Management modules in display order", () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  controller.listModules({}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data[0].id, "dashboard");
  assert.equal(res.body.data.length, 16);
});

test("returns one known module", () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  controller.getModule({ params: { moduleId: "discovery" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.name, "AI Provider Discovery");
});

test("returns 404 for unknown module", () => {
  const controller = createProviderManagementController();
  const res = responseRecorder();
  controller.getModule({ params: { moduleId: "unknown" } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.code, "PROVIDER_MANAGEMENT_MODULE_NOT_FOUND");
});
