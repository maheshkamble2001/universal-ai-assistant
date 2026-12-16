import test from "node:test";
import assert from "node:assert/strict";
import { createTaskResourceCatalogService } from "../../../../src/modules/task-collections/application/taskResourceCatalogService.js";

function setup() {
  const rows = [];
  const TaskResource = {
    async findAll({ where }) {
      return rows.filter((row) =>
        row.owner_user_id === where.owner_user_id &&
        row.archived_at === null &&
        (!where.resource_type || row.resource_type === where.resource_type) &&
        (!where.status || row.status === where.status)
      );
    },
    async findOne({ where }) {
      return rows.find((row) =>
        row.owner_user_id === where.owner_user_id &&
        row.archived_at === null &&
        (where.id === undefined || row.id === where.id) &&
        (where.resource_type === undefined || row.resource_type === where.resource_type) &&
        (where.resource_key === undefined || row.resource_key === where.resource_key)
      ) || null;
    },
    async create(input) {
      const row = {
        id: rows.length + 1,
        ...input,
        async update(patch) { Object.assign(this, patch); },
        toJSON() { return { ...this }; },
      };
      rows.push(row);
      return row;
    },
  };
  return { service: createTaskResourceCatalogService({ TaskResource }), rows };
}

test("creates a catalog resource scoped to the authenticated owner", async () => {
  const { service, rows } = setup();
  const resource = await service.create({
    ownerUserId: 7,
    input: {
      resourceType: "TOOL",
      resourceKey: "github-cli",
      displayName: "GitHub CLI",
      description: "Command-line GitHub client",
      capabilities: ["repository-read"],
      configuration: { access: "read-only" },
    },
  });
  assert.equal(resource.owner_user_id, 7);
  assert.equal(resource.resource_type, "TOOL");
  assert.equal(resource.status, "ACTIVE");
  assert.equal(rows.length, 1);
});

test("rejects duplicate active resource keys for the same owner and type", async () => {
  const { service } = setup();
  const input = { resourceType: "TOOL", resourceKey: "github-cli", displayName: "GitHub CLI" };
  await service.create({ ownerUserId: 7, input });
  await assert.rejects(
    service.create({ ownerUserId: 7, input }),
    (error) => error.code === "RESOURCE_ALREADY_EXISTS" && error.statusCode === 409
  );
});

test("allows different owners to maintain resources with the same key", async () => {
  const { service } = setup();
  const input = { resourceType: "TOOL", resourceKey: "github-cli", displayName: "GitHub CLI" };
  const first = await service.create({ ownerUserId: 7, input });
  const second = await service.create({ ownerUserId: 8, input });
  assert.notEqual(first.owner_user_id, second.owner_user_id);
});

test("lists only the owner's active resources and applies search filters", async () => {
  const { service } = setup();
  await service.create({ ownerUserId: 7, input: { resourceType: "TOOL", resourceKey: "github-cli", displayName: "GitHub CLI" } });
  await service.create({ ownerUserId: 7, input: { resourceType: "API", resourceKey: "maps-api", displayName: "Maps API" } });
  await service.create({ ownerUserId: 8, input: { resourceType: "TOOL", resourceKey: "terminal", displayName: "Terminal" } });
  const results = await service.list({ ownerUserId: 7, resourceType: "TOOL", search: "github" });
  assert.equal(results.length, 1);
  assert.equal(results[0].resource_key, "github-cli");
});

test("updates only mutable catalog fields and status", async () => {
  const { service } = setup();
  const created = await service.create({
    ownerUserId: 7,
    input: { resourceType: "TOOL", resourceKey: "github-cli", displayName: "GitHub CLI" },
  });
  const updated = await service.update({
    ownerUserId: 7,
    resourceId: created.id,
    input: { displayName: "GitHub Command Line", status: "DISABLED", configuration: { access: "read" } },
  });
  assert.equal(updated.display_name, "GitHub Command Line");
  assert.equal(updated.status, "DISABLED");
  assert.deepEqual(updated.configuration_json, { access: "read" });
  assert.equal(updated.resource_key, "github-cli");
});

test("archives a resource without deleting its catalog row", async () => {
  const { service, rows } = setup();
  const created = await service.create({
    ownerUserId: 7,
    input: { resourceType: "TOOL", resourceKey: "github-cli", displayName: "GitHub CLI" },
  });
  const archived = await service.archive({ ownerUserId: 7, resourceId: created.id });
  assert.equal(archived.status, "ARCHIVED");
  assert.ok(archived.archived_at);
  assert.equal(rows.length, 1);
  assert.deepEqual(await service.list({ ownerUserId: 7 }), []);
});

test("prevents another owner from updating or archiving a resource", async () => {
  const { service } = setup();
  const created = await service.create({
    ownerUserId: 7,
    input: { resourceType: "TOOL", resourceKey: "github-cli", displayName: "GitHub CLI" },
  });
  await assert.rejects(
    service.update({ ownerUserId: 8, resourceId: created.id, input: { displayName: "Changed" } }),
    (error) => error.code === "RESOURCE_NOT_FOUND" && error.statusCode === 404
  );
  await assert.rejects(
    service.archive({ ownerUserId: 8, resourceId: created.id }),
    (error) => error.code === "RESOURCE_NOT_FOUND" && error.statusCode === 404
  );
});

test("rejects unsupported resource types and malformed JSON configuration", async () => {
  const { service } = setup();
  await assert.rejects(
    service.create({ ownerUserId: 7, input: { resourceType: "AI_MODEL", resourceKey: "model", displayName: "Model" } }),
    (error) => error.code === "RESOURCE_TYPE_UNSUPPORTED"
  );
  await assert.rejects(
    service.create({ ownerUserId: 7, input: { resourceType: "TOOL", resourceKey: "tool", configuration: "not-json-object" } }),
    (error) => error.code === "INVALID_RESOURCE_JSON"
  );
});
