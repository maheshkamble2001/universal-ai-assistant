import test from "node:test";
import assert from "node:assert/strict";
import { Op } from "sequelize";
import { CLASSIFICATION_TYPES } from "../../../../src/database/models/registerClassificationModels.js";
import { createSequelizeTaskClassificationLinkRepository } from "../../../../src/modules/task-collections/infrastructure/sequelizeTaskClassificationLinkRepository.js";

test("classification search is bounded to active, visible records and searches every registered type", async () => {
  const calls = [];
  const classificationModels = Object.fromEntries(CLASSIFICATION_TYPES.map(({ key }) => [key, {
    async findAll(options) {
      calls.push({ key, options });
      return key === "skills"
        ? [{ id: 31, name: "Node.js", slug: "node-js", description: "Runtime", attributes_json: { domainKey: "it" } }]
        : [];
    },
  }]));
  const repository = createSequelizeTaskClassificationLinkRepository({
    TaskCollection: {},
    Task: {},
    TaskClassificationLink: {},
    classificationModels,
  });

  const results = await repository.searchVisibleClassifications({
    ownerUserId: 7,
    searchTerms: ["node.js", "runtime"],
    limitPerType: 5,
  });

  assert.equal(calls.length, CLASSIFICATION_TYPES.length);
  assert.deepEqual(results, [{
    classificationType: "skills",
    id: 31,
    name: "Node.js",
    slug: "node-js",
    description: "Runtime",
    attributes_json: { domainKey: "it" },
  }]);
  for (const { options } of calls) {
    assert.equal(options.where.status, "ACTIVE");
    assert.equal(options.where.archived_at, null);
    assert.equal(options.limit, 5);
    const [visibility, matching] = options.where[Op.and];
    assert.ok(Array.isArray(visibility[Op.or]));
    assert.ok(visibility[Op.or].some(rule => rule.visibility_scope === "SYSTEM"));
    assert.ok(visibility[Op.or].some(rule => rule.visibility_scope === "PERSONAL" && rule.owner_user_id === 7));
    assert.ok(Array.isArray(matching[Op.or]));
  }
});

test("classification search returns no records without usable search terms", async () => {
  let queried = false;
  const classificationModels = Object.fromEntries(CLASSIFICATION_TYPES.map(({ key }) => [key, {
    async findAll() { queried = true; return []; },
  }]));
  const repository = createSequelizeTaskClassificationLinkRepository({
    TaskCollection: {}, Task: {}, TaskClassificationLink: {}, classificationModels,
  });
  assert.deepEqual(await repository.searchVisibleClassifications({ ownerUserId: 7, searchTerms: [] }), []);
  assert.equal(queried, false);
});
