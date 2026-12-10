import test from "node:test";
import assert from "node:assert/strict";
import { createTaskTagController } from "../../../../src/modules/task-collections/api/createTaskTagController.js";

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
}

test("tag create controller forwards only allowed fields and authenticated owner", async () => {
  let received;
  const controller = createTaskTagController({ service: {
    async create(input) { received = input; return { id: 3, name: "Urgent" }; },
  } });
  const res = response();
  await controller.create({
    params: { collectionId: "7" },
    auth: { userId: 9 },
    body: { name: "Urgent", color: "#abcdef", description: "Important", created_by_user_id: 1, collection_id: 99 },
  }, res);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(received, {
    collectionId: "7", ownerUserId: 9,
    input: { name: "Urgent", color: "#abcdef", description: "Important" },
  });
});

test("tag controller returns service validation errors safely", async () => {
  const controller = createTaskTagController({ service: {
    async create() { throw Object.assign(new Error("Tag name is required."), { statusCode: 400, code: "TASK_TAG_NAME_REQUIRED" }); },
  } });
  const res = response();
  await controller.create({ params: { collectionId: "7" }, auth: { userId: 9 }, body: null }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "TASK_TAG_NAME_REQUIRED");
});

test("tag list controller passes query filters to the service", async () => {
  let received;
  const controller = createTaskTagController({ service: {
    async list(input) { received = input; return []; },
  } });
  const res = response();
  await controller.list({
    params: { collectionId: "7" }, auth: { userId: 9 },
    query: { search: "urgent", status: "ARCHIVED" },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(received, { collectionId: "7", ownerUserId: 9, search: "urgent", status: "ARCHIVED" });
});
